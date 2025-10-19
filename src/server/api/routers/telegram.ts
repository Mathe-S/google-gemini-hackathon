import { z } from "zod";
import { eq, and, gt } from "drizzle-orm";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import {
  parseTelegramMessage,
  getTelegramFileInfo,
  formatDailyNotePath,
  formatDailyNoteName,
  formatMediaPath,
  formatVoiceTranscription,
  type TelegramUpdate,
} from "~/lib/telegram-utils";
import {
  findUserByTelegramId,
  getOrCreateDailyNote,
  appendToDailyNote,
  createMediaNote,
  migrateNotesFromTelegramUser,
} from "~/server/services/note-service";
import { downloadTelegramFile, sendTelegramMessage } from "~/lib/telegram-api";
import { uploadFile, generateUniqueFilename } from "~/lib/google-cloud-storage";
import { transcribeAudioWithRetry } from "~/lib/gemini-transcription";
import { classifyMessageIntentWithRetry } from "~/lib/gemini-intent-classifier";
import {
  getRecentMessages,
  saveMessageContext,
  getKnownPersonsForUser,
} from "~/server/services/message-context-service";
import {
  getOrCreatePersonNote,
  appendToPersonNote,
} from "~/server/services/person-note-service";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";
import { env } from "~/env";
import mime from "mime-types";

// Zod schemas for Telegram webhook validation
const telegramUserSchema = z.object({
  id: z.number(),
  is_bot: z.boolean(),
  first_name: z.string(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  language_code: z.string().optional(),
  is_premium: z.boolean().optional(),
});

const telegramChatSchema = z.object({
  id: z.number(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  type: z.enum(["private", "group", "supergroup", "channel"]),
});

const telegramPhotoSizeSchema = z.object({
  file_id: z.string(),
  file_unique_id: z.string(),
  file_size: z.number(),
  width: z.number(),
  height: z.number(),
});

const telegramVoiceSchema = z.object({
  duration: z.number(),
  mime_type: z.string(),
  file_id: z.string(),
  file_unique_id: z.string(),
  file_size: z.number(),
});

const telegramAudioSchema = z.object({
  file_id: z.string(),
  file_unique_id: z.string(),
  duration: z.number(),
  mime_type: z.string().optional(),
  file_size: z.number().optional(),
  title: z.string().optional(),
  performer: z.string().optional(),
});

const telegramDocumentSchema = z.object({
  file_id: z.string(),
  file_unique_id: z.string(),
  file_name: z.string().optional(),
  mime_type: z.string().optional(),
  file_size: z.number().optional(),
});

const telegramLinkPreviewOptionsSchema = z.object({
  is_disabled: z.boolean(),
  url: z.string().optional(),
  prefer_small_media: z.boolean().optional(),
  prefer_large_media: z.boolean().optional(),
  show_above_text: z.boolean().optional(),
});

const telegramMessageSchema = z.object({
  message_id: z.number(),
  from: telegramUserSchema,
  chat: telegramChatSchema,
  date: z.number(),
  text: z.string().optional(),
  photo: z.array(telegramPhotoSizeSchema).optional(),
  voice: telegramVoiceSchema.optional(),
  audio: telegramAudioSchema.optional(),
  document: telegramDocumentSchema.optional(),
  entities: z.array(z.object({
    offset: z.number(),
    length: z.number(),
    type: z.string(),
  })).optional(),
  link_preview_options: telegramLinkPreviewOptionsSchema.optional(),
});

const telegramUpdateSchema = z.object({
  update_id: z.number(),
  message: telegramMessageSchema,
});

// Accept both single update object and undefined (for direct webhook calls)
// When webhooks POST directly to tRPC endpoint, the input may be undefined
// because tRPC expects its own protocol format
const telegramWebhookSchema = z.preprocess(
  (val) => {
    // For direct webhook calls, val will be undefined
    // We'll handle this by making input optional and checking context
    return val;
  },
  telegramUpdateSchema.optional()
);

export const telegramRouter = createTRPCRouter({
  /**
   * Process incoming Telegram messages from N8N webhook
   */
  processMessage: publicProcedure
    .input(telegramWebhookSchema)
    .mutation(async ({ input, ctx }) => {
      // When webhooks POST directly, input will be undefined
      // We need to get the raw request body from context
      let telegramUpdate: TelegramUpdate | undefined;
      
      if (input) {
        // Normal tRPC client call with proper input
        telegramUpdate = input as unknown as TelegramUpdate;
      } else if (ctx.rawBody) {
        // Direct webhook POST - use rawBody from context
        // Validate it matches the Telegram update structure
        try {
          const parsed = telegramUpdateSchema.optional().parse(ctx.rawBody);
          if (parsed) {
            telegramUpdate = parsed as unknown as TelegramUpdate;
          }
        } catch (error) {
          throw new Error(`Failed to parse webhook payload: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }

      if (!telegramUpdate) {
        throw new Error('No Telegram update data received. Please send a valid Telegram update object.');
      }

      // Log incoming request in development
      if (process.env.NODE_ENV === "development") {
        console.log("=".repeat(80));
        console.log("📥 Telegram Webhook Request Received");
        console.log("=".repeat(80));
        console.log("\nParsed Update:");
        console.log(JSON.stringify(telegramUpdate, null, 2));
        console.log("=".repeat(80));
      }

      const results = [];

      try {
        const result = await processUpdate(telegramUpdate);
        results.push(result);
      } catch (error) {
        console.error("=".repeat(80));
        console.error(`❌ Error processing Telegram update ${telegramUpdate.update_id}`);
        console.error("=".repeat(80));

        // Log the input that caused the error
        console.error("\nFailed Input Data:");
        console.error(JSON.stringify(telegramUpdate, null, 2));

        // Log error details with stack trace
        console.error("\nError Details:");
        if (error instanceof Error) {
          console.error(`Message: ${error.message}`);
          console.error(`Name: ${error.name}`);
          // if (error.stack) {
          //   console.error("\nStack Trace:");
          //   console.error(error.stack);
          // }
        } else {
          console.error(String(error));
        }

        console.error("=".repeat(80));

        results.push({
          success: false,
          updateId: telegramUpdate.update_id,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }

      return {
        processed: results.length,
        results,
      };
    }),
});

/**
 * Check if a text message is a connection request
 */
function isConnectionRequest(text?: string): boolean {
  if (!text) return false;
  const connectionPattern = /^connect:([A-Z0-9]{8})$/i;
  return connectionPattern.test(text);
}

/**
 * Process a single Telegram update
 */
async function processUpdate(update: TelegramUpdate) {
  const { type, telegramId, message } = parseTelegramMessage(update);

  // Handle connection requests without requiring existing user
  if (type === "text" && isConnectionRequest(message.text)) {
    return await handleTextMessage(telegramId, message);
  }

  // For all other message types, ensure user exists in database
  await findUserByTelegramId(telegramId);

  // Handle different message types
  switch (type) {
    case "text":
      return await handleTextMessage(telegramId, message);
    case "photo":
      return await handlePhotoMessage(telegramId, message);
    case "voice":
      return await handleVoiceMessage(telegramId, message);
    case "audio":
      return await handleAudioMessage(telegramId, message);
    case "document":
      return await handleDocumentMessage(telegramId, message);
    case "command":
      return await handleCommandMessage(telegramId, message);
    default:
      return {
        success: true,
        type: "unknown",
        message: "Message type not supported",
      };
  }
}

/**
 * Classify message intent and route to appropriate storage
 * Shared logic used by text, voice, and audio message handlers
 */
async function classifyAndRouteMessage(
  telegramId: bigint,
  messageText: string,
  messageDate: Date,
  shouldAppendToDailyNote = false
): Promise<{
  success: boolean;
  intent: "question" | "note" | "person_note";
  noteId?: number;
  personName?: string;
  path?: string;
  name?: string;
  relatedToPerson?: string;
  confidence?: number;
  saved?: boolean;
}> {
  try {
    // Get message context for intent classification
    const recentMessages = await getRecentMessages(telegramId, 5);
    const knownPersons = await getKnownPersonsForUser(telegramId);

    // Classify message intent using Gemini
    const classification = await classifyMessageIntentWithRetry(
      messageText,
      recentMessages,
      knownPersons
    );

    console.log(`Intent classified as: ${classification.intent}`, {
      relatedToPerson: classification.relatedToPerson,
      confidence: classification.confidence,
    });

    // Route based on intent
    if (classification.intent === "question") {
      // Send polite response without saving
      await sendTelegramMessage(
        Number(telegramId),
        "I'm not able to answer questions yet, but this feature is coming soon! 🚀"
      );

      // Save message context but don't create a note
      await saveMessageContext(
        telegramId,
        messageText,
        "question",
        null
      );

      return {
        success: true,
        intent: "question",
        saved: false,
        relatedToPerson: classification.relatedToPerson ?? undefined,
        confidence: classification.confidence,
      };
    } else if (classification.intent === "person_note" && classification.relatedToPerson) {
      // Save to person-specific note
      const personNote = await getOrCreatePersonNote(
        telegramId,
        classification.relatedToPerson
      );

      if (!personNote) {
        throw new Error("Failed to get or create person note");
      }

      const success = await appendToPersonNote(
        personNote.id,
        messageText,
        personNote.content,
        messageDate
      );

      if (!success) {
        throw new Error("Failed to append to person note");
      }

      // ALSO append to daily note with [About: PersonName] prefix if requested
      if (shouldAppendToDailyNote) {
        const dailyNotePath = formatDailyNotePath(messageDate);
        const dailyNoteName = formatDailyNoteName(messageDate);
        const dailyNote = await getOrCreateDailyNote(telegramId, dailyNotePath, dailyNoteName);

        if (dailyNote) {
          const dailyNoteText = `[About: ${classification.relatedToPerson}] ${messageText}`;
          await appendToDailyNote(
            dailyNote.id,
            dailyNoteText,
            dailyNote.content,
            messageDate
          );
          console.log(`Person note also appended to daily note: ${dailyNote.id}`);
        }
      }

      // Save message context
      await saveMessageContext(
        telegramId,
        messageText,
        "person_note",
        classification.relatedToPerson
      );

      return {
        success: true,
        intent: "person_note",
        noteId: personNote.id,
        personName: personNote.personName,
        relatedToPerson: classification.relatedToPerson,
        confidence: classification.confidence,
      };
    } else {
      // Default: save to daily note
      const path = formatDailyNotePath(messageDate);
      const name = formatDailyNoteName(messageDate);

      const note = await getOrCreateDailyNote(telegramId, path, name);
      if (!note) {
        throw new Error("Failed to get or create daily note");
      }

      const success = await appendToDailyNote(
        note.id,
        messageText,
        note.content,
        messageDate,
      );

      if (!success) {
        throw new Error("Failed to append to daily note");
      }

      // Save message context
      await saveMessageContext(
        telegramId,
        messageText,
        "note",
        null
      );

      return {
        success: true,
        intent: "note",
        noteId: note.id,
        path,
        name,
        relatedToPerson: classification.relatedToPerson ?? undefined,
        confidence: classification.confidence,
      };
    }
  } catch (error) {
    // Fallback to daily note on any error
    console.error("Error classifying intent, falling back to daily note:", error);

    const path = formatDailyNotePath(messageDate);
    const name = formatDailyNoteName(messageDate);

    const note = await getOrCreateDailyNote(telegramId, path, name);
    if (!note) {
      throw new Error("Failed to get or create daily note");
    }

    const success = await appendToDailyNote(
      note.id,
      messageText,
      note.content,
      messageDate,
    );

    if (!success) {
      throw new Error("Failed to append to daily note");
    }

    return {
      success: true,
      intent: "note",
      noteId: note.id,
      path,
      name,
    };
  }
}

/**
 * Handle text messages - check for connection code, classify intent, and route appropriately
 */
async function handleTextMessage(telegramId: bigint, message: { text?: string; date: number }) {
  if (!message.text) {
    throw new Error("Text message has no text content");
  }

  // Check if this is a connection request
  if (isConnectionRequest(message.text)) {
    const connectionPattern = /^connect:([A-Z0-9]{8})$/i;
    const connectionMatch = connectionPattern.exec(message.text);
    const code = connectionMatch![1]!.toUpperCase();
    return await handleConnectionRequest(telegramId, code);
  }

  const messageDate = new Date(message.date * 1000);

  // Use shared classification and routing logic
  // Pass shouldAppendToDailyNote=true so person notes are also copied to daily notes
  const result = await classifyAndRouteMessage(
    telegramId,
    message.text,
    messageDate,
    true // shouldAppendToDailyNote
  );

  // Map the result to the expected return format for text messages
  return {
    success: result.success,
    type: result.intent === "question" ? "question" : result.intent === "person_note" ? "person_note" : "note",
    noteId: result.noteId,
    personName: result.personName,
    path: result.path,
    name: result.name,
    saved: result.saved,
  };
}

/**
 * Handle Telegram account connection request
 */
async function handleConnectionRequest(telegramId: bigint, code: string) {
  try {
    // Look up user by connection token
    const user = await db.query.users.findFirst({
      where: and(
        eq(users.telegramConnectionToken, code),
        gt(users.telegramConnectionTokenExpiry, new Date())
      ),
    });

    if (!user) {
      await sendTelegramMessage(
        Number(telegramId),
        "❌ Invalid or expired connection code. Please generate a new code from the website settings page."
      );
      return {
        success: false,
        type: "connection",
        error: "Invalid or expired code",
      };
    }

    // Check if this Telegram ID is already connected to another account
    const existingConnection = await db.query.users.findFirst({
      where: eq(users.telegramId, telegramId),
    });

    // Check if there's a conflict: existing connection exists and it's not the same user
    if (existingConnection && existingConnection.id !== user.id) {
      await sendTelegramMessage(
        Number(telegramId),
        "❌ This Telegram account is already connected to another user account. Please disconnect it first or use a different Telegram account."
      );
      return {
        success: false,
        type: "connection",
        error: "Telegram ID already connected",
      };
    }

    // Link the accounts
    await db
      .update(users)
      .set({
        telegramId,
        telegramConnectionToken: null,
        telegramConnectionTokenExpiry: null,
      })
      .where(eq(users.id, user.id));

    await sendTelegramMessage(
      Number(telegramId),
      "✅ Success! Your Telegram account has been connected. You can now use all bot features with your authenticated account."
    );

    return {
      success: true,
      type: "connection",
      userId: user.id,
    };
  } catch (error) {
    console.error("Error handling connection request:", error);
    await sendTelegramMessage(
      Number(telegramId),
      "❌ An error occurred while connecting your account. Please try again later."
    );
    return {
      success: false,
      type: "connection",
      error: "Internal error",
    };
  }
}

/**
 * Handle photo messages - upload to GCS and create note
 */
async function handlePhotoMessage(telegramId: bigint, message: { photo?: unknown[]; date: number }) {
  const fileInfo = getTelegramFileInfo(message as never);
  if (!fileInfo) {
    throw new Error("Failed to extract file info from photo message");
  }

  const buffer = await downloadTelegramFile(fileInfo.fileId);
  if (!buffer) {
    throw new Error("Failed to download photo from Telegram");
  }

  const messageDate = new Date(message.date * 1000);
  const folder = formatMediaPath("photos", messageDate);
  const filename = generateUniqueFilename(fileInfo.fileName ?? "photo.jpg", telegramId);
  const contentType = mime.lookup(filename) || "image/jpeg";

  const storageUrl = await uploadFile(buffer, filename, folder, contentType);
  if (!storageUrl) {
    throw new Error("Failed to upload photo to Google Cloud Storage");
  }

  const path = folder;
  const noteId = await createMediaNote(
    telegramId,
    path,
    filename,
    "photo",
    storageUrl,
    {
      fileId: fileInfo.fileId,
      fileSize: fileInfo.fileSize,
      mimeType: contentType,
    },
  );

  if (!noteId) {
    throw new Error("Failed to create photo note");
  }

  return {
    success: true,
    type: "photo",
    noteId,
    storageUrl,
  };
}

/**
 * Handle voice messages - transcribe and classify intent, then route appropriately
 */
async function handleVoiceMessage(telegramId: bigint, message: { voice?: { duration: number; mime_type: string; file_id: string }; date: number }) {
  const fileInfo = getTelegramFileInfo(message as never);
  if (!fileInfo) {
    throw new Error("Failed to extract file info from voice message");
  }

  const buffer = await downloadTelegramFile(fileInfo.fileId);
  if (!buffer) {
    throw new Error("Failed to download voice from Telegram");
  }

  const messageDate = new Date(message.date * 1000);
  const contentType = fileInfo.mimeType ?? "audio/ogg";

  // Transcribe the audio using Gemini AI
  let transcription: string | null = null;
  let transcriptionStatus: "success" | "failed" | "skipped" = "skipped";
  let classificationResult: Awaited<ReturnType<typeof classifyAndRouteMessage>> | null = null;

  try {
    console.log(`Attempting to transcribe voice message (${message.voice?.duration}s, ${contentType})...`);
    transcription = await transcribeAudioWithRetry(buffer, contentType);
    transcriptionStatus = "success";
    console.log(`Transcription successful: ${transcription.length} characters`);

    // Format the transcription with voice metadata
    const formattedTranscription = formatVoiceTranscription(
      transcription,
      message.voice?.duration ?? 0,
      messageDate
    );

    // Classify and route the transcribed message
    // Use the clean transcription for classification, but save the formatted version
    classificationResult = await classifyAndRouteMessage(
      telegramId,
      formattedTranscription,
      messageDate,
      true // shouldAppendToDailyNote for person notes
    );

    console.log(`Voice message classified and routed successfully`);
  } catch (error) {
    transcriptionStatus = "failed";
    console.error("Failed to transcribe voice message:", error);

    // Fallback: save error info to daily note
    const dailyNotePath = formatDailyNotePath(messageDate);
    const dailyNoteName = formatDailyNoteName(messageDate);
    const dailyNote = await getOrCreateDailyNote(telegramId, dailyNotePath, dailyNoteName);

    if (dailyNote) {
      const errorMessage = `🎤 Voice Note (${message.voice?.duration ?? 0}s) - Transcription failed`;
      await appendToDailyNote(
        dailyNote.id,
        errorMessage,
        dailyNote.content,
        messageDate
      );
    }
  }

  return {
    success: true,
    type: "voice",
    transcription,
    transcriptionStatus,
    intent: classificationResult?.intent,
    relatedToPerson: classificationResult?.relatedToPerson,
    confidence: classificationResult?.confidence,
    noteId: classificationResult?.noteId,
    personName: classificationResult?.personName,
  };
}

/**
 * Handle audio messages - transcribe and classify intent, then route appropriately
 */
async function handleAudioMessage(telegramId: bigint, message: { audio?: { duration: number; file_id: string }; date: number }) {
  const fileInfo = getTelegramFileInfo(message as never);
  if (!fileInfo) {
    throw new Error("Failed to extract file info from audio message");
  }

  const buffer = await downloadTelegramFile(fileInfo.fileId);
  if (!buffer) {
    throw new Error("Failed to download audio from Telegram");
  }

  const messageDate = new Date(message.date * 1000);
  const contentType = fileInfo.mimeType ?? "audio/mpeg";

  // Transcribe the audio using Gemini AI
  let transcription: string | null = null;
  let transcriptionStatus: "success" | "failed" | "skipped" = "skipped";
  let classificationResult: Awaited<ReturnType<typeof classifyAndRouteMessage>> | null = null;

  try {
    console.log(`Attempting to transcribe audio message (${message.audio?.duration}s, ${contentType})...`);
    transcription = await transcribeAudioWithRetry(buffer, contentType);
    transcriptionStatus = "success";
    console.log(`Transcription successful: ${transcription.length} characters`);

    // Format the transcription with audio metadata
    const formattedTranscription = formatVoiceTranscription(
      transcription,
      message.audio?.duration ?? 0,
      messageDate
    );

    // Classify and route the transcribed message
    // Use the formatted transcription for both classification and storage
    classificationResult = await classifyAndRouteMessage(
      telegramId,
      formattedTranscription,
      messageDate,
      true // shouldAppendToDailyNote for person notes
    );

    console.log(`Audio message classified and routed successfully`);
  } catch (error) {
    transcriptionStatus = "failed";
    console.error("Failed to transcribe audio message:", error);

    // Fallback: save error info to daily note
    const dailyNotePath = formatDailyNotePath(messageDate);
    const dailyNoteName = formatDailyNoteName(messageDate);
    const dailyNote = await getOrCreateDailyNote(telegramId, dailyNotePath, dailyNoteName);

    if (dailyNote) {
      const errorMessage = `🎤 Audio Note (${message.audio?.duration ?? 0}s) - Transcription failed`;
      await appendToDailyNote(
        dailyNote.id,
        errorMessage,
        dailyNote.content,
        messageDate
      );
    }
  }

  return {
    success: true,
    type: "audio",
    transcription,
    transcriptionStatus,
    intent: classificationResult?.intent,
    relatedToPerson: classificationResult?.relatedToPerson,
    confidence: classificationResult?.confidence,
    noteId: classificationResult?.noteId,
    personName: classificationResult?.personName,
  };
}

/**
 * Handle document messages - upload to GCS and create note
 */
async function handleDocumentMessage(telegramId: bigint, message: { document?: { file_id: string }; date: number }) {
  const fileInfo = getTelegramFileInfo(message as never);
  if (!fileInfo) {
    throw new Error("Failed to extract file info from document message");
  }

  const buffer = await downloadTelegramFile(fileInfo.fileId);
  if (!buffer) {
    throw new Error("Failed to download document from Telegram");
  }

  const messageDate = new Date(message.date * 1000);
  const folder = formatMediaPath("files", messageDate);
  const filename = generateUniqueFilename(fileInfo.fileName ?? "document.bin", telegramId);
  const contentType = fileInfo.mimeType ?? (mime.lookup(filename) || "application/octet-stream");

  const storageUrl = await uploadFile(buffer, filename, folder, contentType);
  if (!storageUrl) {
    throw new Error("Failed to upload document to Google Cloud Storage");
  }

  const path = folder;
  const noteId = await createMediaNote(
    telegramId,
    path,
    filename,
    "file",
    storageUrl,
    {
      fileId: fileInfo.fileId,
      fileSize: fileInfo.fileSize,
      mimeType: contentType,
      originalFileName: fileInfo.fileName,
    },
  );

  if (!noteId) {
    throw new Error("Failed to create document note");
  }

  return {
    success: true,
    type: "document",
    noteId,
    storageUrl,
  };
}

/**
 * Handle command messages - treat as text for now
 */
async function handleCommandMessage(telegramId: bigint, message: { text?: string; date: number }) {
  // For now, just store commands as text in daily notes
  // In the future, you could implement special command handling here
  return await handleTextMessage(telegramId, message);
}
