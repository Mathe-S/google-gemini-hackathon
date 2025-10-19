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
}

export function useActionItemExtraction({
  transcript,
  participants,
  enabled = true,
  config,
  onUpdate,
}: UseActionItemExtractionOptions) {
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const extractorRef = useRef<ActionItemExtractor | null>(null);
  const isExtractingRef = useRef(false);
  const aiRef = useRef<GoogleGenerativeAI | null>(null);

  // Initialize AI and extractor
  useEffect(() => {
    if (!aiRef.current && AI_API_KEY) {
      aiRef.current = new GoogleGenerativeAI(AI_API_KEY);
    }
    if (aiRef.current && !extractorRef.current) {
      extractorRef.current = new ActionItemExtractor(aiRef.current, config);
    }
  }, [config]);

  // Auto-extract when transcript updates
  useEffect(() => {
    if (!enabled || !extractorRef.current || !transcript || participants.length === 0) {
      return;
    }

    // Prevent concurrent extractions
    if (isExtractingRef.current) {
      return;
    }

    const performExtraction = async () => {
      isExtractingRef.current = true;
      setIsExtracting(true);
      setError(null);

      try {
        const extractionResult = await extractorRef.current!.extract(
          transcript,
          participants
        );

        setResult(extractionResult);
        onUpdate?.(extractionResult);
      } catch (err) {
        console.error("[useActionItemExtraction] Error:", err);
        setError(err instanceof Error ? err.message : "Extraction failed");
      } finally {
        setIsExtracting(false);
        isExtractingRef.current = false;
      }
    };

    void performExtraction();
  }, [transcript, participants, enabled, onUpdate]);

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
  }, [transcript, participants, onUpdate]);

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
