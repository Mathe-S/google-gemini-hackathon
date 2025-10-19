/**
 * Meeting Action Item Extraction System
 * 
 * Intelligently extracts action items, decisions, and follow-up information
 * from live meeting transcripts using Gemini API.
 */

import type { GoogleGenerativeAI } from "@google/generative-ai";

// ============================================================================
// Types
// ============================================================================

export interface Participant {
  name: string;
  email?: string;
  role?: string;
  aliases?: string[]; // Common variations: "John", "Johnny", "Mr. Smith"
}

export interface ActionItem {
  id: string;
  description: string;
  assignee: string | null; // Matched to actual participant name
  assigneeConfidence: "high" | "medium" | "low"; // How confident we are in the match
  deadline: Date | null;
  deadlineText: string | null; // Original text: "next Tuesday"
  priority: "high" | "medium" | "low";
  context: string; // What topic was being discussed
  extractedAt: Date;
  sourceText: string; // Exact quote from transcript
}

export interface Decision {
  id: string;
  description: string;
  participants: string[]; // Who was involved in the decision
  context: string;
  extractedAt: Date;
  sourceText: string;
}

export interface NextMeeting {
  suggestedDate: Date | null;
  suggestedDateText: string | null;
  agenda: string[];
  participants: string[];
}

export interface ExtractionResult {
  actionItems: ActionItem[];
  decisions: Decision[];
  nextMeeting: NextMeeting | null;
  confidence: number; // Overall confidence in extraction (0-1)
  processedLength: number; // How much of transcript was processed
}

export interface ExtractionConfig {
  minTranscriptLength?: number; // Don't process until at least this many chars
  updateThreshold?: number; // Process when this many new chars added
  participantMatchThreshold?: number; // Fuzzy match threshold (0-1)
  conservativeMode?: boolean; // Only extract very explicit commitments
}

// ============================================================================
// Action Item Extractor Class
// ============================================================================

export class ActionItemExtractor {
  private ai: GoogleGenerativeAI;
  private lastProcessedLength = 0;
  private lastExtractionTime = 0;
  private cachedResult: ExtractionResult | null = null;
  private config: Required<ExtractionConfig>;

  constructor(ai: GoogleGenerativeAI, config: ExtractionConfig = {}) {
    this.ai = ai;
    this.config = {
      minTranscriptLength: config.minTranscriptLength ?? 200,
      updateThreshold: config.updateThreshold ?? 300,
      participantMatchThreshold: config.participantMatchThreshold ?? 0.7,
      conservativeMode: config.conservativeMode ?? false,
    };
  }

  /**
   * Main extraction method - intelligently decides when to process
   */
  async extract(
    transcript: string,
    participants: Participant[],
    forceUpdate = false
  ): Promise<ExtractionResult> {
    // Skip if transcript too short
    if (transcript.length < this.config.minTranscriptLength && !forceUpdate) {
      return this.getEmptyResult();
    }

    // Skip if not enough new content (unless forced)
    const newContentLength = transcript.length - this.lastProcessedLength;
    if (newContentLength < this.config.updateThreshold && !forceUpdate) {
      return this.cachedResult ?? this.getEmptyResult();
    }

    // Throttle: don't process more than once every 5 seconds
    const now = Date.now();
    if (now - this.lastExtractionTime < 5000 && !forceUpdate) {
      return this.cachedResult ?? this.getEmptyResult();
    }

    try {
      this.lastExtractionTime = now;
      
      // Extract from transcript
      const result = await this.performExtraction(transcript, participants);
      
      // Update tracking
      this.lastProcessedLength = transcript.length;
      this.cachedResult = result;
      
      return result;
    } catch (error) {
      console.error("[ActionItemExtractor] Extraction failed:", error);
      // Return cached result or empty result on error
      return this.cachedResult ?? this.getEmptyResult();
    }
  }

  /**
   * Force immediate extraction (e.g., when meeting ends)
   */
  async extractFinal(
    transcript: string,
    participants: Participant[]
  ): Promise<ExtractionResult> {
    return this.extract(transcript, participants, true);
  }

  /**
   * Core extraction logic using Gemini
   */
  private async performExtraction(
    transcript: string,
    participants: Participant[]
  ): Promise<ExtractionResult> {
    const prompt = this.buildExtractionPrompt(transcript, participants);
    
    try {
      const model = this.ai.getGenerativeModel({ 
        model: "gemini-2.0-flash-exp",
      });

      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1, // Low temperature for consistent extraction
          responseMimeType: "application/json",
        },
      });

      const responseText = result.response.text();
      const parsed = JSON.parse(responseText) as GeminiExtractionResponse;

      // Transform Gemini response to our format
      return this.transformGeminiResponse(parsed, participants, transcript);
    } catch (error) {
      console.error("[ActionItemExtractor] Gemini API error:", error);
      throw error;
    }
  }

  /**
   * Build comprehensive prompt for Gemini
   */
  private buildExtractionPrompt(
    transcript: string,
    participants: Participant[]
  ): string {
    const participantList = participants
      .map(p => {
        const aliases = p.aliases?.length ? ` (also: ${p.aliases.join(", ")})` : "";
        const role = p.role ? ` - ${p.role}` : "";
        return `- ${p.name}${aliases}${role}`;
      })
      .join("\n");

    const conservativeGuidance = this.config.conservativeMode
      ? `
IMPORTANT: Be VERY conservative. Only extract action items that are:
- Explicitly stated as commitments ("I will...", "John agreed to...", "We decided that...")
- Have clear ownership (not vague like "someone should...")
- Are actual tasks, not just discussion topics
`
      : "";

    return `You are analyzing a meeting transcript to extract action items, decisions, and follow-up information.

MEETING PARTICIPANTS:
${participantList}

TRANSCRIPT:
${transcript}

${conservativeGuidance}

EXTRACTION GUIDELINES:

**Action Items:**
- Only extract explicit commitments and volunteered tasks
- Match assignees to the participant list above (handle name variations)
- If assignee is unclear, set to null and mark confidence as "low"
- Extract deadlines from natural language ("next Tuesday", "end of week", "by Friday")
- Infer priority from urgency language:
  - HIGH: "urgent", "ASAP", "critical", "immediately", "today"
  - MEDIUM: "soon", "this week", "by Friday", specific near-term dates
  - LOW: "when you can", "eventually", "sometime", vague future
- Capture the context (what topic was being discussed)
- Include the exact quote from the transcript

**Decisions:**
- Extract key conclusions and agreements
- Look for decision language: "we agreed", "decided to", "going with", "settled on"
- Note who was involved in the decision
- Distinguish from mere suggestions or discussions

**Next Meeting:**
- Identify if a follow-up meeting was discussed
- Extract suggested date/time if mentioned
- Capture proposed agenda items
- Note who should attend

**Name Matching:**
- Match variations: "John" → "John Doe", "Mr. Smith" → "John Smith"
- Use aliases provided in participant list
- If multiple matches possible, choose most likely based on context
- If no good match, use the name as stated and mark confidence as "low"

**Date Parsing:**
- Convert relative dates to absolute (assume meeting is today)
- "tomorrow" → tomorrow's date
- "next Tuesday" → next Tuesday's date
- "end of week" → this Friday
- "next week" → 7 days from now
- If date is vague, set date to null but keep the text

**Confidence Scoring:**
- HIGH: Explicit assignment with clear name match
- MEDIUM: Implied assignment or partial name match
- LOW: Vague assignment or no name match

Return JSON with this structure:
{
  "actionItems": [
    {
      "description": "Task description",
      "assignee": "Matched participant name or null",
      "assigneeConfidence": "high" | "medium" | "low",
      "deadline": "ISO date string or null",
      "deadlineText": "Original text like 'next Tuesday'",
      "priority": "high" | "medium" | "low",
      "context": "What topic was being discussed",
      "sourceText": "Exact quote from transcript"
    }
  ],
  "decisions": [
    {
      "description": "What was decided",
      "participants": ["Names of people involved"],
      "context": "Topic context",
      "sourceText": "Exact quote"
    }
  ],
  "nextMeeting": {
    "suggestedDate": "ISO date string or null",
    "suggestedDateText": "Original text",
    "agenda": ["Agenda item 1", "Agenda item 2"],
    "participants": ["Names"]
  } or null,
  "confidence": 0.85
}

Be accurate and conservative. Only extract what you're confident about.`;
  }

  /**
   * Transform Gemini's response to our internal format
   */
  private transformGeminiResponse(
    geminiResponse: GeminiExtractionResponse,
    participants: Participant[],
    transcript: string
  ): ExtractionResult {
    const actionItems: ActionItem[] = geminiResponse.actionItems.map((item, idx) => ({
      id: `action_${Date.now()}_${idx}`,
      description: item.description,
      assignee: this.matchParticipant(item.assignee, participants),
      assigneeConfidence: item.assigneeConfidence,
      deadline: item.deadline ? new Date(item.deadline) : null,
      deadlineText: item.deadlineText,
      priority: item.priority,
      context: item.context,
      extractedAt: new Date(),
      sourceText: item.sourceText,
    }));

    const decisions: Decision[] = geminiResponse.decisions.map((decision, idx) => ({
      id: `decision_${Date.now()}_${idx}`,
      description: decision.description,
      participants: decision.participants.map(name => 
        this.matchParticipant(name, participants) ?? name
      ),
      context: decision.context,
      extractedAt: new Date(),
      sourceText: decision.sourceText,
    }));

    const nextMeeting: NextMeeting | null = geminiResponse.nextMeeting ? {
      suggestedDate: geminiResponse.nextMeeting.suggestedDate 
        ? new Date(geminiResponse.nextMeeting.suggestedDate) 
        : null,
      suggestedDateText: geminiResponse.nextMeeting.suggestedDateText,
      agenda: geminiResponse.nextMeeting.agenda,
      participants: geminiResponse.nextMeeting.participants.map(name =>
        this.matchParticipant(name, participants) ?? name
      ),
    } : null;

    return {
      actionItems,
      decisions,
      nextMeeting,
      confidence: geminiResponse.confidence,
      processedLength: transcript.length,
    };
  }

  /**
   * Match a name from transcript to actual participant
   * Handles variations, nicknames, and fuzzy matching
   */
  private matchParticipant(
    name: string | null,
    participants: Participant[]
  ): string | null {
    if (!name) return null;

    const nameLower = name.toLowerCase().trim();

    // Exact match
    for (const p of participants) {
      if (p.name.toLowerCase() === nameLower) {
        return p.name;
      }
    }

    // Alias match
    for (const p of participants) {
      if (p.aliases?.some(alias => alias.toLowerCase() === nameLower)) {
        return p.name;
      }
    }

    // Partial match (first name or last name)
    for (const p of participants) {
      const parts = p.name.toLowerCase().split(" ");
      if (parts.some(part => part === nameLower)) {
        return p.name;
      }
    }

    // Fuzzy match (contains)
    for (const p of participants) {
      if (p.name.toLowerCase().includes(nameLower) || 
          nameLower.includes(p.name.toLowerCase())) {
        return p.name;
      }
    }

    // No match found
    return null;
  }

  /**
   * Get empty result structure
   */
  private getEmptyResult(): ExtractionResult {
    return {
      actionItems: [],
      decisions: [],
      nextMeeting: null,
      confidence: 0,
      processedLength: 0,
    };
  }

  /**
   * Reset state (e.g., for new meeting)
   */
  reset(): void {
    this.lastProcessedLength = 0;
    this.lastExtractionTime = 0;
    this.cachedResult = null;
  }
}

// ============================================================================
// Gemini Response Types
// ============================================================================

interface GeminiExtractionResponse {
  actionItems: Array<{
    description: string;
    assignee: string | null;
    assigneeConfidence: "high" | "medium" | "low";
    deadline: string | null;
    deadlineText: string | null;
    priority: "high" | "medium" | "low";
    context: string;
    sourceText: string;
  }>;
  decisions: Array<{
    description: string;
    participants: string[];
    context: string;
    sourceText: string;
  }>;
  nextMeeting: {
    suggestedDate: string | null;
    suggestedDateText: string | null;
    agenda: string[];
    participants: string[];
  } | null;
  confidence: number;
}
