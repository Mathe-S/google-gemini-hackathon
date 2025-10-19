/**
 * React hook for extracting action items from meeting transcripts
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { 
  ActionItemExtractor, 
  type ExtractionResult, 
  type Participant,
  type ExtractionConfig 
} from "~/lib/action-item-extractor";

const AI_API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY ?? "";

interface UseActionItemExtractionOptions {
  transcript: string;
  participants: Participant[];
  enabled?: boolean;
  config?: ExtractionConfig;
  onUpdate?: (result: ExtractionResult) => void;
  autoTriggerWordCount?: number; // Auto-extract every N words (default: 100)
}

export function useActionItemExtraction({
  transcript,
  participants,
  enabled = true,
  config,
  onUpdate,
  autoTriggerWordCount = 100,
}: UseActionItemExtractionOptions) {
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const extractorRef = useRef<ActionItemExtractor | null>(null);
  const isExtractingRef = useRef(false);
  const aiRef = useRef<GoogleGenerativeAI | null>(null);
  
  // Track word count for auto-triggering
  const lastProcessedWordCount = useRef(0);
  const lastExtractionTime = useRef(0);

  // Initialize AI and extractor
  useEffect(() => {
    if (!aiRef.current && AI_API_KEY) {
      aiRef.current = new GoogleGenerativeAI(AI_API_KEY);
    }
    if (aiRef.current && !extractorRef.current) {
      extractorRef.current = new ActionItemExtractor(aiRef.current, config);
    }
  }, [config]);

  // Auto-extract when transcript updates (word count based)
  useEffect(() => {
    if (!enabled || !extractorRef.current || !transcript || participants.length === 0) {
      return;
    }

    // Prevent concurrent extractions
    if (isExtractingRef.current) {
      return;
    }

    // Count words in transcript
    const currentWordCount = transcript.split(/\s+/).filter(w => w.length > 0).length;
    const newWords = currentWordCount - lastProcessedWordCount.current;
    const timeSinceLastExtraction = Date.now() - lastExtractionTime.current;
    
    // Only trigger if we have enough new words AND enough time has passed
    const MIN_TIME_BETWEEN_EXTRACTIONS = 30000; // 30 seconds
    const shouldExtract = 
      newWords >= autoTriggerWordCount &&
      timeSinceLastExtraction >= MIN_TIME_BETWEEN_EXTRACTIONS &&
      currentWordCount >= 50; // Minimum total words

    if (!shouldExtract) {
      return;
    }

    console.log('[ActionItems] Auto-triggering extraction:', {
      newWords,
      totalWords: currentWordCount,
      timeSinceLastExtraction: Math.floor(timeSinceLastExtraction / 1000) + 's'
    });

    let isMounted = true;

    const performExtraction = async () => {
      isExtractingRef.current = true;
      setIsExtracting(true);
      setError(null);
      lastExtractionTime.current = Date.now();

      try {
        const extractionResult = await extractorRef.current!.extract(
          transcript,
          participants
        );

        if (isMounted) {
          // Merge with existing results to avoid duplicates
          setResult(prevResult => {
            if (!prevResult) return extractionResult;

            // Deduplicate action items
            const existingIds = new Set(prevResult.actionItems.map(item => item.id));
            const newItems = extractionResult.actionItems.filter(
              item => !existingIds.has(item.id)
            );

            // Deduplicate decisions
            const existingDecisionTexts = new Set(
              prevResult.decisions.map(d => d.description.toLowerCase())
            );
            const newDecisions = extractionResult.decisions.filter(
              d => !existingDecisionTexts.has(d.description.toLowerCase())
            );

            console.log('[ActionItems] Deduplication:', {
              existingItems: prevResult.actionItems.length,
              newItemsFound: extractionResult.actionItems.length,
              newItemsAdded: newItems.length,
              duplicatesSkipped: extractionResult.actionItems.length - newItems.length
            });

            return {
              actionItems: [...prevResult.actionItems, ...newItems],
              decisions: [...prevResult.decisions, ...newDecisions],
              nextMeeting: extractionResult.nextMeeting || prevResult.nextMeeting,
              confidence: extractionResult.confidence,
              processedLength: extractionResult.processedLength,
            };
          });
          
          lastProcessedWordCount.current = currentWordCount;
          onUpdate?.(extractionResult);
        }
      } catch (err) {
        console.error("[useActionItemExtraction] Error:", err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Extraction failed");
        }
      } finally {
        if (isMounted) {
          setIsExtracting(false);
        }
        isExtractingRef.current = false;
      }
    };

    void performExtraction();

    return () => {
      isMounted = false;
    };
    // onUpdate is intentionally excluded - should be stable from parent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, participants, enabled, autoTriggerWordCount]);

  // Force final extraction (e.g., when meeting ends)
  const extractFinal = useCallback(async () => {
    if (!extractorRef.current || !transcript || participants.length === 0) {
      return null;
    }

    setIsExtracting(true);
    setError(null);

    try {
      const extractionResult = await extractorRef.current.extractFinal(
        transcript,
        participants
      );

      setResult(extractionResult);
      onUpdate?.(extractionResult);
      return extractionResult;
    } catch (err) {
      console.error("[useActionItemExtraction] Final extraction error:", err);
      setError(err instanceof Error ? err.message : "Final extraction failed");
      return null;
    } finally {
      setIsExtracting(false);
    }
    // onUpdate is intentionally excluded - should be stable from parent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, participants]);

  // Reset extractor state
  const reset = useCallback(() => {
    extractorRef.current?.reset();
    setResult(null);
    setError(null);
    setIsExtracting(false);
  }, []);

  return {
    result,
    isExtracting,
    error,
    extractFinal,
    reset,
  };
}
