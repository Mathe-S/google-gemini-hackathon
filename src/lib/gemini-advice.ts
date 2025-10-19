/**
 * Gemini-powered conversation advice generator
 * Generates talking points and advice based on person notes
 */

import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { env } from "~/env";

const genAI = new GoogleGenerativeAI(env.NEXT_PUBLIC_GEMINI_API_KEY);

export interface ConversationAdvice {
  talkingPoints: string[];
  topics: string[];
  warnings: string[];
  summary: string;
}

/**
 * Generate conversation advice based on person notes
 *
 * @param personName - Person's name
 * @param notes - Person's notes (markdown format)
 * @param meetingContext - Optional context about the current meeting
 * @returns Conversation advice with talking points and topics
 */
export async function generateConversationAdvice(
  personName: string,
  notes: string,
  meetingContext?: string
): Promise<ConversationAdvice> {
  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-exp",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            talkingPoints: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.STRING },
              description: "Key talking points to bring up in conversation (3-5 items)",
            },
            topics: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.STRING },
              description: "Topics this person is interested in or relevant to discuss",
            },
            warnings: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.STRING },
              description: "Important things to remember or avoid (e.g., sensitive topics, preferences)",
            },
            summary: {
              type: SchemaType.STRING,
              description: "Brief summary of relationship and context (1-2 sentences)",
            },
          },
          required: ["talkingPoints", "topics", "warnings", "summary"],
        },
      },
    });

    const prompt = `You are an AI assistant helping prepare for a conversation with ${personName}.

Based on the following notes about ${personName}, provide conversation advice:

${notes || "(No notes available)"}

${meetingContext ? `\nCurrent meeting context: ${meetingContext}` : ""}

Analyze the notes and provide:
1. **Talking Points**: Specific things to mention or ask about (follow-ups, recent events, shared interests)
2. **Topics**: General topics they care about or are relevant to discuss
3. **Warnings**: Important things to remember or avoid (sensitive topics, preferences, dislikes)
4. **Summary**: Brief context about your relationship with this person

Be concise, actionable, and helpful. Focus on making the conversation natural and meaningful.`;

    const result = await model.generateContent(prompt);
    const response = result.response.text();
    const advice = JSON.parse(response) as ConversationAdvice;

    return advice;
  } catch (error) {
    console.error("Error generating conversation advice:", error);

    // Return default advice if generation fails
    return {
      talkingPoints: ["Ask how they've been", "Follow up on previous conversations"],
      topics: ["General catch-up", "Current events"],
      warnings: [],
      summary: `Meeting with ${personName}`,
    };
  }
}

/**
 * Generate meeting summary insights for a person
 * Used after a meeting to enrich person notes
 *
 * @param personName - Person's name
 * @param transcript - Meeting transcript or key points
 * @param existingNotes - Existing notes about the person
 * @returns Summary insights to append to notes
 */
export async function generateMeetingInsights(
  personName: string,
  transcript: string,
  existingNotes?: string
): Promise<string> {
  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-exp",
    });

    const prompt = `You are helping summarize a meeting conversation with ${personName}.

${existingNotes ? `Existing notes about ${personName}:\n${existingNotes}\n` : ""}

Meeting transcript or key points:
${transcript}

Generate a concise summary (2-4 bullet points) of:
- Key topics discussed with ${personName}
- Important information learned or shared
- Any action items or follow-ups
- Notable insights about their interests or concerns

Format as markdown bullet points. Be specific and actionable.`;

    const result = await model.generateContent(prompt);
    const insights = result.response.text();

    return insights.trim();
  } catch (error) {
    console.error("Error generating meeting insights:", error);
    return `- Met with ${personName}\n- Discussed various topics`;
  }
}
