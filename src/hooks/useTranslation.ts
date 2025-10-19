/**
 * Hook for Chrome Translation API
 * Provides on-demand translation for transcript text
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { translateWithGemini, translateBatchWithGemini } from "~/lib/gemini-translator";

// Type definitions for Chrome Translator API
interface TranslatorInstance {
  translate(text: string): Promise<string>;
  translateStreaming(text: string): AsyncIterable<string>;
}

interface TranslatorOptions {
  sourceLanguage: string;
  targetLanguage: string;
  monitor?: (monitor: {
    addEventListener(event: string, callback: (e: { loaded: number }) => void): void;
  }) => void;
}

interface TranslatorAPI {
  availability(options: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(options: TranslatorOptions): Promise<TranslatorInstance>;
}

// Extend global interface
declare global {
  const Translator: TranslatorAPI | undefined;
}

interface UseTranslationOptions {
  sourceLanguage?: string;
  targetLanguage?: string;
}

export function useTranslation({
  sourceLanguage = "en",
  targetLanguage = "es",
}: UseTranslationOptions = {}) {
  const [isTranslating, setIsTranslating] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true); // Always available with Gemini fallback
  const [error, setError] = useState<string | null>(null);
  const [useChromeAPI, setUseChromeAPI] = useState(false);
  const translatorRef = useRef<TranslatorInstance | null>(null);

  // Check if Chrome Translation API is available (optional enhancement)
  useEffect(() => {
    const checkAvailability = async () => {
      console.log('[Translation] Checking Chrome Translation API...');
      console.log('[Translation] Translator:', typeof Translator);
      
      if (typeof Translator === 'undefined') {
        console.log('[Translation] Chrome API not found, using Gemini fallback');
        setUseChromeAPI(false);
        return;
      }

      try {
        const availability = await Translator.availability({
          sourceLanguage,
          targetLanguage,
        });
        console.log('[Translation] Chrome API availability:', availability);

        if (availability === "readily" || availability === "after-download") {
          setUseChromeAPI(true);
          console.log('[Translation] Using Chrome Translation API');
        } else {
          setUseChromeAPI(false);
          console.log('[Translation] Using Gemini fallback');
        }
      } catch (err) {
        console.error("[Translation] Chrome API check failed, using Gemini:", err);
        setUseChromeAPI(false);
      }
    };

    void checkAvailability();
  }, [sourceLanguage, targetLanguage]);

  // Initialize translator
  const initializeTranslator = useCallback(async () => {
    if (typeof Translator === 'undefined') {
      throw new Error("Translation API not available");
    }

    if (translatorRef.current) {
      return translatorRef.current;
    }

    try {
      console.log('[Translation] Creating translator...');
      const translator = await Translator.create({
        sourceLanguage,
        targetLanguage,
      });
      console.log('[Translation] Translator created successfully');
      translatorRef.current = translator;
      return translator;
    } catch (err) {
      console.error("[Translation] Error creating translator:", err);
      throw new Error("Failed to create translator");
    }
  }, [sourceLanguage, targetLanguage]);

  // Translate text
  const translate = useCallback(
    async (text: string): Promise<string> => {
      if (!text || text.trim().length === 0) {
        return text;
      }

      setIsTranslating(true);
      setError(null);

      try {
        // Try Chrome API first if available, otherwise use Gemini
        if (useChromeAPI) {
          console.log('[Translation] Using Chrome API');
          const translator = await initializeTranslator();
          const translatedText = await translator.translate(text);
          return translatedText;
        } else {
          console.log('[Translation] Using Gemini API');
          const translatedText = await translateWithGemini(text, targetLanguage, sourceLanguage);
          return translatedText;
        }
      } catch (err) {
        console.error("[Translation] Error translating text:", err);
        setError("Translation failed");
        return text; // Return original text on error
      } finally {
        setIsTranslating(false);
      }
    },
    [initializeTranslator, useChromeAPI, targetLanguage, sourceLanguage],
  );

  // Translate multiple texts in batch
  const translateBatch = useCallback(
    async (texts: string[]): Promise<string[]> => {
      if (texts.length === 0) {
        return [];
      }

      setIsTranslating(true);
      setError(null);

      try {
        // Use Gemini for batch translations (more efficient)
        console.log('[Translation] Batch translating with Gemini');
        const translations = await translateBatchWithGemini(texts, targetLanguage, sourceLanguage);
        return translations;
      } catch (err) {
        console.error("[Translation] Error translating batch:", err);
        setError("Batch translation failed");
        return texts; // Return original texts on error
      } finally {
        setIsTranslating(false);
      }
    },
    [targetLanguage, sourceLanguage],
  );

  // Change target language
  const setTargetLanguage = useCallback((newTargetLanguage: string) => {
    // Reset translator when language changes
    translatorRef.current = null;
  }, []);

  return {
    translate,
    translateBatch,
    isTranslating,
    isAvailable,
    error,
    setTargetLanguage,
    sourceLanguage,
    targetLanguage,
  };
}
