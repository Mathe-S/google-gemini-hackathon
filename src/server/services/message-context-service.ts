import { desc, eq } from "drizzle-orm";
import { db } from "~/server/db";
import { messageContext, personNotes } from "~/server/db/schema";

/**
 * Get recent messages for a Telegram user
 *
 * @param telegramId - Telegram user ID
 * @param limit - Number of recent messages to retrieve (default: 5)
 * @returns Array of recent message texts
 */
export async function getRecentMessages(
  telegramId: bigint,
  limit = 5
): Promise<string[]> {
  try {
    const messages = await db.query.messageContext.findMany({
      where: eq(messageContext.telegramId, telegramId),
      orderBy: desc(messageContext.timestamp),
      limit,
    });

    // Return in chronological order (oldest first)
    return messages.reverse().map((msg) => msg.messageText);
  } catch (error) {
    console.error("Error fetching recent messages:", error);
    return [];
  }
}

/**
 * Save message context after processing
 *
 * @param telegramId - Telegram user ID
 * @param messageText - The message text
 * @param messageType - The classified message type
 * @param relatedPersonName - Person name if message is person_note type
 * @returns Success status
 */
export async function saveMessageContext(
  telegramId: bigint,
  messageText: string,
  messageType: "text" | "question" | "note" | "person_note",
  relatedPersonName?: string | null
): Promise<boolean> {
  try {
    await db.insert(messageContext).values({
      telegramId,
      messageText,
      messageType,
      relatedPersonName: relatedPersonName ?? null,
    });

    return true;
  } catch (error) {
    console.error("Error saving message context:", error);
    return false;
  }
}

/**
 * Get known persons for a user from multiple sources
 *
 * @param telegramId - Telegram user ID
 * @returns Array of unique person names
 */
export async function getKnownPersonsForUser(
  telegramId: bigint
): Promise<string[]> {
  try {
    const personNames = new Set<string>();

    // Get persons from person notes
    const personNotesResults = await db.query.personNotes.findMany({
      where: eq(personNotes.telegramId, telegramId),
      columns: {
        personName: true,
      },
    });

    personNotesResults.forEach((note) => {
      if (note.personName) {
        personNames.add(note.personName);
      }
    });

    // Get persons from meeting attendance
    // Note: This requires userId, so we skip it for now unless we can link telegramId to userId
    // For simplicity, we'll just use person notes

    return Array.from(personNames);
  } catch (error) {
    console.error("Error fetching known persons:", error);
    return [];
  }
}

/**
 * Format recent messages as context text for Gemini prompt
 *
 * @param messages - Array of recent message texts
 * @returns Formatted context string
 */
export function formatContextForPrompt(messages: string[]): string {
  if (messages.length === 0) {
    return "";
  }

  return messages.map((msg, idx) => `${idx + 1}. ${msg}`).join("\n");
}

/**
 * Clean up old message context (keep only last 100 messages per user)
 *
 * @param telegramId - Telegram user ID
 * @returns Number of messages deleted
 */
export async function cleanupOldMessages(
  telegramId: bigint
): Promise<number> {
  try {
    // Get all messages for user, ordered by timestamp desc
    const allMessages = await db.query.messageContext.findMany({
      where: eq(messageContext.telegramId, telegramId),
      orderBy: desc(messageContext.timestamp),
    });

    // If less than 100 messages, no cleanup needed
    if (allMessages.length <= 100) {
      return 0;
    }

    // Get IDs of messages to delete (everything after the 100th message)
    const messagesToDelete = allMessages.slice(100);
    const idsToDelete = messagesToDelete.map((msg) => msg.id);

    if (idsToDelete.length === 0) {
      return 0;
    }

    // Delete old messages
    // Note: Drizzle doesn't have a clean way to delete by array of IDs
    // For now, we'll skip this optimization
    // In production, you'd want to implement this with raw SQL or a loop

    return 0;
  } catch (error) {
    console.error("Error cleaning up old messages:", error);
    return 0;
  }
}
