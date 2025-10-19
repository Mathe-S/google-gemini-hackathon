/**
 * Real-Time Action Item Detection Hook
 * Monitors transcript changes and extracts action items as people speak
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { GoogleGenerativeAI } from "@google/generative-ai";
import type { ActionItem, Decision, Participant } from "~/lib/action-item-extractor";
import { toast } from "sonner";

const AI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY ?? "";
const MIN_NEW_WORDS = 100; // Trigger extraction after 100 new words
const DEBOUNCE_MS = 30000; // Wait 30 seconds between extractions

interface UseRealtimeActionItemsOptions {
  transcript: string;
  participants: Participant[];
  enabled: boolean;
}

/**
 * Count words in text
 */
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Calculate string similarity (0-1 scale)
 */
function calculateSimilarity(str1: string, str2: string): number {
  const words1 = str1.toLowerCase().split(/\s+/).filter(Boolean);
  const words2 = str2.toLowerCase().split(/\s+/).filter(Boolean);
  
  if (words1.length === 0 || words2.length === 0) return 0;
  
  const commonWords = words1.filter(word => words2.includes(word));
  return commonWords.length / Math.max(words1.length, words2.length);
}

/**
 * Generate unique ID
 */
function generateUniqueId(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export function useRealtimeActionItems({
  transcript,
  participants,
  enabled,
}: UseRealtimeActionItemsOptions) {
  const [actionItems, setActionItems] = useState<ActionItem[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tracking refs
  const lastProcessedTranscript = useRef("");
  const processingInProgress = useRef(false);
  const lastProcessingTime = useRef(0);
  const aiRef = useRef<GoogleGenerativeAI | null>(null);

  // Initialize AI
  useEffect(() => {
    if (!aiRef.current && AI_API_KEY) {
      aiRef.current = new GoogleGenerativeAI(AI_API_KEY);
    }
  }, []);

  /**
   * Merge new action items with existing ones (deduplicate)
   */
  const mergeActionItems = useCallback(
    (existing: ActionItem[], newItems: ActionItem[]): ActionItem[] => {
      const merged = [...existing];

      for (const newItem of newItems) {
        // Check if this item already exists
        const isDuplicate = existing.some(
          (existingItem) =>
            existingItem.assignee === newItem.assignee &&
            calculateSimilarity(existingItem.description, newItem.description) > 0.8
        );

        // Only add if not duplicate
        if (!isDuplicate) {
          merged.push({
            ...newItem,
            id: generateUniqueId(),
            extractedAt: new Date(),
          });
          console.log("[RealtimeActionItems] New action item detected:", newItem.description);
        }
      }

      return merged;
    },
    []
  );

  /**
   * Merge new decisions with existing ones (deduplicate)
   */
  const mergeDecisions = useCallback(
    (existing: Decision[], newDecisions: Decision[]): Decision[] => {
      const merged = [...existing];

      for (const newDecision of newDecisions) {
        // Check if this decision already exists
        const isDuplicate = existing.some(
          (existingDecision) =>
            calculateSimilarity(existingDecision.description, newDecision.description) > 0.8
        );

        if (!isDuplicate) {
          merged.push({
            ...newDecision,
            id: generateUniqueId(),
            extractedAt: new Date(),
          });
          console.log("[RealtimeActionItems] New decision detected:", newDecision.description);
        }
      }

      return merged;
    },
    []
  );

  /**
   * Extract action items from transcript using Gemini
   */
  const extractFromTranscript = useCallback(
    async (transcriptText: string): Promise<{ actionItems: ActionItem[]; decisions: Decision[] }> => {
      if (!aiRef.current || participants.length === 0) {
        return { actionItems: [], decisions: [] };
      }

      const participantList = participants
        .map((p) => `- ${p.name}${p.role ? ` (${p.role})` : ""}`)
        .join("\n");

      const prompt = `Analyze this meeting transcript and extract action items and decisions.

PARTICIPANTS:
${participantList}

TRANSCRIPT:
${transcriptText}

Extract:
1. Action items - explicit commitments with assignees
2. Decisions - key conclusions or agreements made

Return JSON with this structure:
{
  "actionItems": [
    {
      "description": "Task description",
      "assignee": "Person name from participant list or null",
      "deadline": "ISO date string or null",
      "deadlineText": "Original deadline text like 'next Tuesday'",
      "priority": "high" | "medium" | "low",
      "context": "What was being discussed",
      "sourceText": "Exact quote from transcript"
    }
  ],
  "decisions": [
    {
      "description": "What was decided",
      "participants": ["Names involved"],
      "context": "Topic context",
      "sourceText": "Exact quote"
    }
  ]
}

Be accurate and conservative. Only extract clear commitments and decisions.`;

      try {
        const model = aiRef.current.getGenerativeModel({
          model: "gemini-2.0-flash-exp",
        });

        const result = await model.generateContent({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        });

        const responseText = result.response.text();
        const parsed = JSON.parse(responseText);

        return {
          actionItems: parsed.actionItems || [],
          decisions: parsed.decisions || [],
        };
      } catch (error) {
        console.error("[RealtimeActionItems] Extraction error:", error);
        throw error;
      }
    },
    [participants]
  );

  /**
   * Process transcript and update state
   */
  const processTranscript = useCallback(
    async (transcriptText: string) => {
      if (processingInProgress.current) return;

      processingInProgress.current = true;
      setIsProcessing(true);
      setError(null);

      try {
        console.log("[RealtimeActionItems] Processing transcript...");

        // Extract action items using Gemini
        const results = await extractFromTranscript(transcriptText);

        // Merge with existing items (deduplicate)
        const mergedItems = mergeActionItems(actionItems, results.actionItems);
        const mergedDecisions = mergeDecisions(decisions, results.decisions);

        // Update state
        setActionItems(mergedItems);
        setDecisions(mergedDecisions);

        // Update tracking variables
        lastProcessedTranscript.current = transcriptText;
        lastProcessingTime.current = Date.now();

        // Show toast if new items found
        const newItemCount = mergedItems.length - actionItems.length;
        const newDecisionCount = mergedDecisions.length - decisions.length;
        if (newItemCount > 0 || newDecisionCount > 0) {
          toast.success(
            `Detected ${newItemCount} new action ${newItemCount === 1 ? "item" : "items"}${
              newDecisionCount > 0 ? ` and ${newDecisionCount} decision${newDecisionCount === 1 ? "" : "s"}` : ""
            }`
          );
        }
      } catch (err) {
        console.error("[RealtimeActionItems] Processing failed:", err);
        setError("Failed to extract action items");
        toast.error("Failed to extract action items");
      } finally {
        processingInProgress.current = false;
        setIsProcessing(false);
      }
    },
    [actionItems, decisions, extractFromTranscript, mergeActionItems, mergeDecisions]
  );

  /**
   * Check if transcript should be processed
   */
  const onTranscriptUpdate = useCallback(
    (newTranscript: string) => {
      if (!enabled || !newTranscript.trim()) return;

      const oldWordCount = countWords(lastProcessedTranscript.current);
      const newWordCount = countWords(newTranscript);
      const newWords = newWordCount - oldWordCount;
      const timeSinceLastProcessing = Date.now() - lastProcessingTime.current;

      console.log(
        `[RealtimeActionItems] Transcript update: ${newWords} new words, ${Math.floor(timeSinceLastProcessing / 1000)}s since last processing`
      );

      // Trigger if: 100+ new words, not processing, 30+ seconds since last run
      if (
        newWords >= MIN_NEW_WORDS &&
        !processingInProgress.current &&
        timeSinceLastProcessing >= DEBOUNCE_MS
      ) {
        console.log("[RealtimeActionItems] Triggering extraction");
        void processTranscript(newTranscript);
      }
    },
    [enabled, processTranscript]
  );

  /**
   * Monitor transcript changes
   */
  useEffect(() => {
    if (enabled && transcript) {
      onTranscriptUpdate(transcript);
    }
  }, [transcript, enabled, onTranscriptUpdate]);

  /**
   * Force extraction (for end of meeting)
   */
  const forceExtraction = useCallback(async () => {
    if (!transcript.trim()) return { actionItems: [], decisions: [] };

    await processTranscript(transcript);
    return { actionItems, decisions };
  }, [transcript, actionItems, decisions, processTranscript]);

  /**
   * Reset state
   */
  const reset = useCallback(() => {
    setActionItems([]);
    setDecisions([]);
    setIsProcessing(false);
    setError(null);
    lastProcessedTranscript.current = "";
    lastProcessingTime.current = 0;
    processingInProgress.current = false;
  }, []);

  return {
    actionItems,
    decisions,
    isProcessing,
    error,
    forceExtraction,
    reset,
  };
}
