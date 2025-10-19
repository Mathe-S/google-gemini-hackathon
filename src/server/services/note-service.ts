import { eq, and, isNull } from "drizzle-orm";
import { db } from "~/server/db";
import { notes, users } from "~/server/db/schema";
import type { TelegramUser } from "~/lib/telegram-utils";
import { formatTimestamp } from "~/lib/telegram-utils";

/**
 * Find a user by Telegram ID
 * Throws an error if the user is not found
 */
export async function findUserByTelegramId(
  telegramId: bigint,
): Promise<{ id: string; telegramId: bigint }> {
  // Try to find existing user with this Telegram ID
  const existingUser = await db.query.users.findFirst({
    where: eq(users.telegramId, telegramId),
  });

  if (!existingUser) {
    throw new Error(
      `User not found for Telegram ID ${telegramId}. Please connect your Telegram account via the website settings.`
    );
  }

  return {
    id: existingUser.id,
    telegramId: existingUser.telegramId!,
  };
}

/**
 * Get or create a daily note for a specific date
 */
export async function getOrCreateDailyNote(
  telegramId: bigint,
  path: string,
  name: string,
): Promise<{ id: number; content: string } | null> {
  try {
    // Find existing note
    const existingNote = await db.query.notes.findFirst({
      where: and(
        eq(notes.telegramId, telegramId),
        eq(notes.path, path),
        eq(notes.name, name),
        eq(notes.noteType, "daily"),
      ),
    });

    if (existingNote) {
      return {
        id: existingNote.id,
        content: existingNote.content,
      };
    }

    // Create new daily note
    const [newNote] = await db.insert(notes).values({
      telegramId,
      path,
      name,
      content: "",
      noteType: "daily",
    }).returning();

    if (!newNote) {
      throw new Error("Failed to create new daily note");
    }

    return {
      id: newNote.id,
      content: newNote.content,
    };
  } catch (error) {
    console.error("Error getting or creating daily note:", error);
    return null;
  }
}

/**
 * Append text to a daily note
 */
export async function appendToDailyNote(
  noteId: number,
  text: string,
  currentContent: string,
  timestamp?: Date,
): Promise<boolean> {
  try {
    const timeStr = formatTimestamp(timestamp ?? new Date());
    const newEntry = `\n[${timeStr}] ${text}`;
    const updatedContent = currentContent + newEntry;

    await db.update(notes)
      .set({ content: updatedContent })
      .where(eq(notes.id, noteId));

    return true;
  } catch (error) {
    console.error("Error appending to daily note:", error);
    return false;
  }
}

/**
 * Create a media note (photo, audio, file)
 */
export async function createMediaNote(
  telegramId: bigint,
  path: string,
  name: string,
  noteType: "photo" | "audio" | "file",
  storageUrl: string,
  metadata?: Record<string, unknown>,
): Promise<number | null> {
  try {
    const [newNote] = await db.insert(notes).values({
      telegramId,
      path,
      name,
      content: "",
      noteType,
      storageUrl,
      metadata: metadata ?? null,
    }).returning({ id: notes.id });

    return newNote?.id ?? null;
  } catch (error) {
    console.error("Error creating media note:", error);
    return null;
  }
}

/**
 * Get all notes for a Telegram user
 */
export async function getNotesByTelegramId(telegramId: bigint) {
  try {
    return await db.query.notes.findMany({
      where: eq(notes.telegramId, telegramId),
      orderBy: (notes, { desc }) => [desc(notes.createdAt)],
    });
  } catch (error) {
    console.error("Error getting notes by Telegram ID:", error);
    return [];
  }
}

/**
 * Migrate notes from a temporary Telegram user to a Clerk user
 * This updates all notes with the given telegramId to set the userId field
 */
export async function migrateNotesFromTelegramUser(
  telegramId: bigint,
  newUserId: string,
): Promise<boolean> {
  try {
    // Update all notes that have this telegramId but no userId
    await db
      .update(notes)
      .set({ userId: newUserId })
      .where(and(eq(notes.telegramId, telegramId), isNull(notes.userId)));

    return true;
  } catch (error) {
    console.error("Error migrating notes from Telegram user:", error);
    return false;
  }
}
