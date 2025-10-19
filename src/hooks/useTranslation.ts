/**
 * Hook for Chrome Translation API
 * Provides on-demand translation for transcript text
 */

import { useState, useCallback, useRef, useEffect } from "react";

// Type definitions for Chrome Translation API
interface TranslationLanguageOptions {
  sourceLanguage: string;
  targetLanguage: string;
}

interface Translator {
  translate(text: string): Promise<string>;
}

interface TranslationAPI {
  canTranslate(options: TranslationLanguageOptions): Promise<string>;
  createTranslator(options: TranslationLanguageOptions): Promise<Translator>;
}

// Extend window interface
declare global {
  interface Window {
    translation?: TranslationAPI;
  }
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
  const [isAvailable, setIsAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const translatorRef = useRef<Translator | null>(null);

  // Check if Translation API is available
  useEffect(() => {
    const checkAvailability = async () => {
      if (!window.translation) {
        setError("Translation API not available in this browser");
        setIsAvailable(false);
        return;
      }

      try {
        const canTranslate = await window.translation.canTranslate({
          sourceLanguage,
          targetLanguage,
        });

        if (canTranslate === "no") {
          setError(`Translation from ${sourceLanguage} to ${targetLanguage} is not supported`);
          setIsAvailable(false);
        } else if (canTranslate === "readily") {
          setIsAvailable(true);
          setError(null);
        } else if (canTranslate === "after-download") {
          setIsAvailable(true);
          setError("Translation model needs to be downloaded");
        }
      } catch (err) {
        console.error("[Translation] Error checking availability:", err);
        setError("Failed to check translation availability");
        setIsAvailable(false);
      }
    };

    void checkAvailability();
  }, [sourceLanguage, targetLanguage]);

  // Initialize translator
  const initializeTranslator = useCallback(async () => {
    if (!window.translation) {
      throw new Error("Translation API not available");
    }

    if (translatorRef.current) {
      return translatorRef.current;
    }

    try {
      const translator = await window.translation.createTranslator({
        sourceLanguage,
        targetLanguage,
      });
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
        const translator = await initializeTranslator();
        const translatedText = await translator.translate(text);
        return translatedText;
      } catch (err) {
        console.error("[Translation] Error translating text:", err);
        setError("Translation failed");
        return text; // Return original text on error
      } finally {
        setIsTranslating(false);
      }
    },
    [initializeTranslator],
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
        const translator = await initializeTranslator();
        const translations = await Promise.all(
          texts.map((text) => translator.translate(text)),
        );
        return translations;
      } catch (err) {
        console.error("[Translation] Error translating batch:", err);
        setError("Batch translation failed");
        return texts; // Return original texts on error
      } finally {
        setIsTranslating(false);
      }
    },
    [initializeTranslator],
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
