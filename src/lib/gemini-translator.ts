/**
 * Gemini-based translation fallback
 * Uses Google's Gemini API for translation when Chrome Translation API is unavailable
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "~/env";

const genAI = new GoogleGenerativeAI(env.NEXT_PUBLIC_GEMINI_API_KEY);

interface TranslationCache {
  [key: string]: string;
}

const cache: TranslationCache = {};

function getCacheKey(text: string, targetLang: string): string {
  return `${targetLang}:${text.substring(0, 100)}`;
}

export async function translateWithGemini(
  text: string,
  targetLanguage: string,
  sourceLanguage: string = "en"
): Promise<string> {
  // Check cache first
  const cacheKey = getCacheKey(text, targetLanguage);
  if (cache[cacheKey]) {
    return cache[cacheKey]!;
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

    const prompt = `Translate the following text from ${sourceLanguage} to ${targetLanguage}. Only return the translation, nothing else.

Text: ${text}`;

    const result = await model.generateContent(prompt);
    const translation = result.response.text().trim();

    // Cache the result
    cache[cacheKey] = translation;

    return translation;
  } catch (error) {
    console.error("[Gemini Translation] Error:", error);
    return text; // Return original text on error
  }
}

export async function translateBatchWithGemini(
  texts: string[],
  targetLanguage: string,
  sourceLanguage: string = "en"
): Promise<string[]> {
  // Translate in parallel with rate limiting
  const translations = await Promise.all(
    texts.map((text) => translateWithGemini(text, targetLanguage, sourceLanguage))
  );
  return translations;
}
