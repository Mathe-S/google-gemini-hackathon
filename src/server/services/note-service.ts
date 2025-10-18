import { eq, and } from "drizzle-orm";
import { db } from "~/server/db";
import { notes, users } from "~/server/db/schema";
import type { TelegramUser } from "~/lib/telegram-utils";
import { formatTimestamp } from "~/lib/telegram-utils";

/**
 * Find or create a user by Telegram ID
 */
export async function findOrCreateUserByTelegramId(
  telegramId: bigint,
  telegramUser: TelegramUser,
): Promise<{ id: string; telegramId: bigint } | null> {
  try {
    // Try to find existing user with this Telegram ID
    const existingUser = await db.query.users.findFirst({
      where: eq(users.telegramId, telegramId),
    });

    if (existingUser) {
      return {
        id: existingUser.id,
        telegramId: existingUser.telegramId!,
      };
    }

    // For Telegram-only users, we create a user record with a generated ID
    // In production, you might want to handle this differently or link to Clerk later
    const userId = `telegram_${telegramId}`;

    // Create new user from Telegram data
    await db.insert(users).values({
      id: userId,
      email: `${telegramId}@telegram.temp`, // Temporary email
      firstName: telegramUser.first_name,
      lastName: telegramUser.last_name ?? null,
      telegramId,
    }).onConflictDoNothing();

    return {
      id: userId,
      telegramId,
    };
  } catch (error) {
    console.error("Error finding or creating user by Telegram ID:", error);
    return null;
  }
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
