import { eq, and, sql } from "drizzle-orm";
import { db } from "~/server/db";
import { personNotes } from "~/server/db/schema";
import { formatTimestamp } from "~/lib/telegram-utils";

/**
 * Get or create a person note for a specific person
 *
 * @param telegramId - Telegram user ID
 * @param personName - Person's name (will be normalized to lowercase for matching)
 * @returns Person note with ID and current content
 */
export async function getOrCreatePersonNote(
  telegramId: bigint,
  personName: string
): Promise<{ id: number; content: string; personName: string } | null> {
  try {
    // Normalize person name for case-insensitive matching
    const normalizedName = personName.trim();

    // Try to find existing person note (case-insensitive)
    const existingNote = await db.query.personNotes.findFirst({
      where: and(
        eq(personNotes.telegramId, telegramId),
        sql`LOWER(${personNotes.personName}) = LOWER(${normalizedName})`
      ),
    });

    if (existingNote) {
      return {
        id: existingNote.id,
        content: existingNote.content,
        personName: existingNote.personName,
      };
    }

    // Create new person note
    const [newNote] = await db
      .insert(personNotes)
      .values({
        telegramId,
        personName: normalizedName,
        content: "",
        noteType: "telegram",
      })
      .returning();

    if (!newNote) {
      throw new Error("Failed to create person note");
    }

    return {
      id: newNote.id,
      content: newNote.content,
      personName: newNote.personName,
    };
  } catch (error) {
    console.error("Error getting or creating person note:", error);
    return null;
  }
}

/**
 * Append text to a person note
 *
 * @param noteId - Person note ID
 * @param text - Text to append
 * @param currentContent - Current note content
 * @param timestamp - Optional timestamp (defaults to now)
 * @returns Success status
 */
export async function appendToPersonNote(
  noteId: number,
  text: string,
  currentContent: string,
  timestamp?: Date
): Promise<boolean> {
  try {
    const timeStr = formatTimestamp(timestamp ?? new Date());
    const newEntry = `\n[${timeStr}] ${text}`;
    const updatedContent = currentContent + newEntry;

    await db
      .update(personNotes)
      .set({ content: updatedContent })
      .where(eq(personNotes.id, noteId));

    return true;
  } catch (error) {
    console.error("Error appending to person note:", error);
    return false;
  }
}

/**
 * Get all person notes for a Telegram user
 *
 * @param telegramId - Telegram user ID
 * @returns Array of person notes
 */
export async function getPersonNotesByTelegramId(telegramId: bigint) {
  try {
    return await db.query.personNotes.findMany({
      where: eq(personNotes.telegramId, telegramId),
      orderBy: (personNotes, { desc }) => [desc(personNotes.updatedAt)],
    });
  } catch (error) {
    console.error("Error getting person notes by Telegram ID:", error);
    return [];
  }
}

/**
 * Get all person notes for a Clerk user
 *
 * @param userId - Clerk user ID
 * @returns Array of person notes
 */
export async function getPersonNotesByUserId(userId: string) {
  try {
    return await db.query.personNotes.findMany({
      where: eq(personNotes.userId, userId),
      orderBy: (personNotes, { desc }) => [desc(personNotes.updatedAt)],
    });
  } catch (error) {
    console.error("Error getting person notes by user ID:", error);
    return [];
  }
}

/**
 * Link a person note to a face database ID
 *
 * @param noteId - Person note ID
 * @param faceId - Face database ID (null to unlink)
 * @returns Success status
 */
export async function linkPersonNoteToFaceId(
  noteId: number,
  faceId: string | null
): Promise<boolean> {
  try {
    await db
      .update(personNotes)
      .set({ personFaceId: faceId })
      .where(eq(personNotes.id, noteId));

    return true;
  } catch (error) {
    console.error("Error linking person note to face ID:", error);
    return false;
  }
}

/**
 * Update person note content manually
 *
 * @param noteId - Person note ID
 * @param content - New content
 * @returns Success status
 */
export async function updatePersonNoteContent(
  noteId: number,
  content: string
): Promise<boolean> {
  try {
    await db
      .update(personNotes)
      .set({ content })
      .where(eq(personNotes.id, noteId));

    return true;
  } catch (error) {
    console.error("Error updating person note content:", error);
    return false;
  }
}

/**
 * Migrate person notes from Telegram user to Clerk user
 *
 * @param telegramId - Telegram user ID
 * @param userId - Clerk user ID
 * @returns Success status
 */
export async function migratePersonNotesFromTelegramUser(
  telegramId: bigint,
  userId: string
): Promise<boolean> {
  try {
    await db
      .update(personNotes)
      .set({ userId })
      .where(and(eq(personNotes.telegramId, telegramId), sql`${personNotes.userId} IS NULL`));

    return true;
  } catch (error) {
    console.error("Error migrating person notes:", error);
    return false;
  }
}

/**
 * Get person note by face database ID
 *
 * @param faceId - Face database ID from IndexedDB
 * @param userId - Clerk user ID
 * @returns Person note or null if not found
 */
export async function getPersonNoteByFaceId(faceId: string, userId: string) {
  try {
    return await db.query.personNotes.findFirst({
      where: and(
        eq(personNotes.personFaceId, faceId),
        eq(personNotes.userId, userId)
      ),
    });
  } catch (error) {
    console.error("Error getting person note by face ID:", error);
    return null;
  }
}

/**
 * Get person note by person name (for linking during face detection)
 *
 * @param personName - Person's name
 * @param userId - Clerk user ID
 * @returns Person note or null if not found
 */
export async function getPersonNoteByName(personName: string, userId: string) {
  try {
    const normalizedName = personName.trim();
    return await db.query.personNotes.findFirst({
      where: and(
        eq(personNotes.userId, userId),
        sql`LOWER(${personNotes.personName}) = LOWER(${normalizedName})`
      ),
    });
  } catch (error) {
    console.error("Error getting person note by name:", error);
    return null;
  }
}

/**
 * Create or update person note from face recognition
 * This links a face ID to a person note automatically
 *
 * @param personName - Person's name
 * @param faceId - Face database ID
 * @param userId - Clerk user ID
 * @returns Person note with ID and content
 */
export async function createOrUpdatePersonNoteFromFace(
  personName: string,
  faceId: string,
  userId: string
): Promise<{ id: number; content: string; personName: string } | null> {
  try {
    const normalizedName = personName.trim();

    // Check if note already exists for this person
    const existingNote = await getPersonNoteByName(normalizedName, userId);

    if (existingNote) {
      // Update the face ID if not already set
      if (!existingNote.personFaceId) {
        await db
          .update(personNotes)
          .set({ personFaceId: faceId })
          .where(eq(personNotes.id, existingNote.id));
      }

      return {
        id: existingNote.id,
        content: existingNote.content,
        personName: existingNote.personName,
      };
    }

    // Create new person note with face ID
    const [newNote] = await db
      .insert(personNotes)
      .values({
        userId,
        personName: normalizedName,
        personFaceId: faceId,
        content: "",
        noteType: "manual",
      })
      .returning();

    if (!newNote) {
      throw new Error("Failed to create person note");
    }

    return {
      id: newNote.id,
      content: newNote.content,
      personName: newNote.personName,
    };
  } catch (error) {
    console.error("Error creating or updating person note from face:", error);
    return null;
  }
}
