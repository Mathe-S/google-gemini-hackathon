import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { z } from "zod";
import { env } from "~/env";

/**
 * Gemini AI client for intent classification
 */
const genAI = new GoogleGenerativeAI(env.NEXT_PUBLIC_GEMINI_API_KEY);

/**
 * Zod schema for intent classification response
 */
export const IntentClassificationSchema = z.object({
  intent: z.enum(["question", "note", "person_note"]),
  relatedToPerson: z.string().nullable(),
  confidence: z.number().min(0).max(1),
});

export type IntentClassification = z.infer<typeof IntentClassificationSchema>;

/**
 * Classify message intent using Google Gemini AI
 *
 * @param messageText - The message to classify
 * @param recentContext - Recent message history (last 5 messages)
 * @param knownPersons - List of known person names from face DB and notes
 * @returns Intent classification result
 * @throws Error if classification fails
 */
export async function classifyMessageIntent(
  messageText: string,
  recentContext: string[],
  knownPersons: string[]
): Promise<IntentClassification> {
  try {
    // Build context string
    const contextStr = recentContext.length > 0
      ? `\n\nRecent conversation:\n${recentContext.join("\n")}`
      : "";

    const knownPersonsStr = knownPersons.length > 0
      ? `\n\nKnown persons: ${knownPersons.join(", ")}`
      : "";

    // Create system prompt for intent classification
    const prompt = `You are an intelligent message classifier for a personal note-taking system. Analyze the following message and classify its intent.

Intent types:
1. **question**: The user is asking a question that expects an answer (starts with "what", "how", "why", "when", "where", "who", "can you", "do you", etc.)
2. **person_note**: The message contains information about a specific person (name mentioned, pronouns with context, relationship info, contact details, meeting notes, etc.)
3. **note**: General notes, reminders, thoughts, or observations that don't fit the above categories

Guidelines:
- Questions should NOT be saved as notes - classify as "question" even if they mention people
- Person notes should reference a specific person by name or pronoun with clear context
- Use recent conversation context to resolve pronouns (he/she/they/him/her)
- If a person is mentioned but it's a question, classify as "question"
- For person notes, extract the person's full name if available
- Default to "note" if unsure

Message to classify: "${messageText}"${contextStr}${knownPersonsStr}

Analyze the message and respond with the intent classification.`;

    // Use Gemini 2.0 Flash with structured output
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-exp",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            intent: {
              type: SchemaType.STRING,
              description: "The classified intent type",
            },
            relatedToPerson: {
              type: SchemaType.STRING,
              nullable: true,
              description: "The person's name if intent is person_note, null otherwise",
            },
            confidence: {
              type: SchemaType.NUMBER,
              description: "Confidence score between 0 and 1",
            },
          },
          required: ["intent", "relatedToPerson", "confidence"],
        },
      },
    });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    if (!text?.trim().length) {
      throw new Error("Gemini returned empty response");
    }

    // Parse JSON response
    const parsed = JSON.parse(text) as unknown;
    const validated = IntentClassificationSchema.parse(parsed);

    return validated;
  } catch (error) {
    console.error("Error classifying message intent with Gemini:", error);

    // Provide more specific error messages
    if (error instanceof Error) {
      if (error.message.includes("quota")) {
        throw new Error("Gemini API quota exceeded. Please try again later.");
      } else if (error.message.includes("rate limit")) {
        throw new Error("Rate limit exceeded. Please try again in a moment.");
      }
    }

    throw new Error(
      `Failed to classify message intent: ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }
}

/**
 * Classify message intent with retry logic for transient failures
 *
 * @param messageText - The message to classify
 * @param recentContext - Recent message history
 * @param knownPersons - List of known person names
 * @param maxRetries - Maximum number of retry attempts (default: 2)
 * @returns Intent classification result
 */
export async function classifyMessageIntentWithRetry(
  messageText: string,
  recentContext: string[],
  knownPersons: string[],
  maxRetries = 2
): Promise<IntentClassification> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await classifyMessageIntent(messageText, recentContext, knownPersons);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Unknown error");

      // Don't retry on quota errors
      if (lastError.message.includes("quota")) {
        throw lastError;
      }

      // Don't retry on the last attempt
      if (attempt === maxRetries) {
        break;
      }

      // Exponential backoff: wait 1s, then 2s
      const waitTime = Math.pow(2, attempt) * 1000;
      console.log(
        `Intent classification attempt ${attempt + 1} failed, retrying in ${waitTime}ms...`
      );
      await new Promise((resolve) => setTimeout(resolve, waitTime));
    }
  }

  // Fallback to general note on failure
  console.warn("Intent classification failed, falling back to 'note' intent");
  return {
    intent: "note",
    relatedToPerson: null,
    confidence: 0,
  };
}
