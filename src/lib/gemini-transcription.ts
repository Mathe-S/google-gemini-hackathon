import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "~/env";

/**
 * Gemini AI client for audio transcription
 */
const genAI = new GoogleGenerativeAI(env.NEXT_PUBLIC_GEMINI_API_KEY);

/**
 * Transcribe audio using Google Gemini AI
 *
 * @param audioBuffer - The audio file buffer
 * @param mimeType - The MIME type of the audio (e.g., "audio/ogg", "audio/mp3")
 * @param languageHint - Optional language hint (e.g., "en", "es", "fr")
 * @returns The transcribed text
 * @throws Error if transcription fails
 */
export async function transcribeAudio(
  audioBuffer: Buffer,
  mimeType: string,
  languageHint = "en"
): Promise<string> {
  try {
    // Convert buffer to base64
    const base64Audio = audioBuffer.toString("base64");

    // Use Gemini Pro model for multimodal input
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

    // Create the prompt for transcription
    const prompt = languageHint === "en"
      ? "Please transcribe this audio file. Return only the transcribed text without any additional commentary or formatting."
      : `Please transcribe this audio file. The audio is likely in ${languageHint} language. Return only the transcribed text without any additional commentary or formatting.`;

    // Send audio to Gemini for transcription
    const result = await model.generateContent([
      {
        inlineData: {
          data: base64Audio,
          mimeType: mimeType,
        },
      },
      prompt,
    ]);

    const response = result.response;
    const transcription = response.text();

    if (!transcription?.trim().length) {
      throw new Error("Gemini returned empty transcription");
    }

    return transcription.trim();
  } catch (error) {
    console.error("Error transcribing audio with Gemini:", error);

    // Provide more specific error messages
    if (error instanceof Error) {
      if (error.message.includes("quota")) {
        throw new Error("Gemini API quota exceeded. Please try again later.");
      } else if (error.message.includes("rate limit")) {
        throw new Error("Rate limit exceeded. Please try again in a moment.");
      } else if (error.message.includes("invalid")) {
        throw new Error("Invalid audio format. Supported formats: OGG, MP3, WAV, M4A.");
      }
    }

    throw new Error(`Failed to transcribe audio: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

/**
 * Transcribe audio with retry logic for transient failures
 *
 * @param audioBuffer - The audio file buffer
 * @param mimeType - The MIME type of the audio
 * @param languageHint - Optional language hint
 * @param maxRetries - Maximum number of retry attempts (default: 2)
 * @returns The transcribed text
 */
export async function transcribeAudioWithRetry(
  audioBuffer: Buffer,
  mimeType: string,
  languageHint = "en",
  maxRetries = 2
): Promise<string> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await transcribeAudio(audioBuffer, mimeType, languageHint);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Unknown error");

      // Don't retry on quota or invalid format errors
      if (lastError.message.includes("quota") || lastError.message.includes("Invalid audio format")) {
        throw lastError;
      }

      // Don't retry on the last attempt
      if (attempt === maxRetries) {
        break;
      }

      // Exponential backoff: wait 1s, then 2s
      const waitTime = Math.pow(2, attempt) * 1000;
      console.log(`Transcription attempt ${attempt + 1} failed, retrying in ${waitTime}ms...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }

  throw lastError ?? new Error("Transcription failed after retries");
}
