import { z } from "zod";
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
  findOrCreateUserByTelegramId,
  getOrCreateDailyNote,
  appendToDailyNote,
  createMediaNote,
} from "~/server/services/note-service";
import { downloadTelegramFile } from "~/lib/telegram-api";
import { uploadFile, generateUniqueFilename } from "~/lib/google-cloud-storage";
import { transcribeAudioWithRetry } from "~/lib/gemini-transcription";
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
 * Process a single Telegram update
 */
async function processUpdate(update: TelegramUpdate) {
  const { type, telegramId, user, message } = parseTelegramMessage(update);

  // Ensure user exists in database
  const dbUser = await findOrCreateUserByTelegramId(telegramId, user);
  if (!dbUser) {
    throw new Error("Failed to find or create user");
  }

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
 * Handle text messages - append to daily note
 */
async function handleTextMessage(telegramId: bigint, message: { text?: string; date: number }) {
  if (!message.text) {
    throw new Error("Text message has no text content");
  }

  const messageDate = new Date(message.date * 1000);
  const path = formatDailyNotePath(messageDate);
  const name = formatDailyNoteName(messageDate);

  const note = await getOrCreateDailyNote(telegramId, path, name);
  if (!note) {
    throw new Error("Failed to get or create daily note");
  }

  const success = await appendToDailyNote(
    note.id,
    message.text,
    note.content,
    messageDate,
  );

  if (!success) {
    throw new Error("Failed to append to daily note");
  }

  return {
    success: true,
    type: "text",
    noteId: note.id,
    path,
    name,
  };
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
 * Handle voice messages - upload to GCS, transcribe, and create note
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
  const folder = formatMediaPath("audio", messageDate);
  const filename = generateUniqueFilename(fileInfo.fileName ?? "voice.ogg", telegramId);
  const contentType = fileInfo.mimeType ?? "audio/ogg";

  // Upload audio to GCS
  const storageUrl = await uploadFile(buffer, filename, folder, contentType);
  if (!storageUrl) {
    throw new Error("Failed to upload voice to Google Cloud Storage");
  }

  // Transcribe the audio using Gemini AI
  let transcription: string | null = null;
  let transcriptionStatus: "success" | "failed" | "skipped" = "skipped";
  let transcriptionError: string | null = null;

  try {
    console.log(`Attempting to transcribe voice message (${message.voice?.duration}s, ${contentType})...`);
    transcription = await transcribeAudioWithRetry(buffer, contentType);
    transcriptionStatus = "success";
    console.log(`Transcription successful: ${transcription.length} characters`);

    // Append transcription to daily note
    const dailyNotePath = formatDailyNotePath(messageDate);
    const dailyNoteName = formatDailyNoteName(messageDate);
    const dailyNote = await getOrCreateDailyNote(telegramId, dailyNotePath, dailyNoteName);

    if (dailyNote) {
      const formattedTranscription = formatVoiceTranscription(
        transcription,
        message.voice?.duration ?? 0,
        storageUrl,
        messageDate
      );

      await appendToDailyNote(
        dailyNote.id,
        formattedTranscription,
        dailyNote.content,
        messageDate
      );
      console.log(`Transcription appended to daily note: ${dailyNote.id}`);
    } else {
      console.warn("Failed to get or create daily note for transcription");
    }
  } catch (error) {
    transcriptionStatus = "failed";
    transcriptionError = error instanceof Error ? error.message : "Unknown error";
    console.error("Failed to transcribe voice message:", error);
    // Continue to create media note even if transcription fails
  }

  // Create media note with transcription metadata
  const path = folder;
  const noteId = await createMediaNote(
    telegramId,
    path,
    filename,
    "audio",
    storageUrl,
    {
      fileId: fileInfo.fileId,
      fileSize: fileInfo.fileSize,
      mimeType: contentType,
      duration: message.voice?.duration,
      transcription: transcription ?? undefined,
      transcriptionStatus,
      transcriptionError: transcriptionError ?? undefined,
      transcriptionTimestamp: transcriptionStatus === "success" ? new Date().toISOString() : undefined,
    },
  );

  if (!noteId) {
    throw new Error("Failed to create voice note");
  }

  return {
    success: true,
    type: "voice",
    noteId,
    storageUrl,
    transcription,
    transcriptionStatus,
  };
}

/**
 * Handle audio messages - upload to GCS and create note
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
  const folder = formatMediaPath("audio", messageDate);
  const filename = generateUniqueFilename(fileInfo.fileName ?? "audio.mp3", telegramId);
  const contentType = fileInfo.mimeType ?? "audio/mpeg";

  const storageUrl = await uploadFile(buffer, filename, folder, contentType);
  if (!storageUrl) {
    throw new Error("Failed to upload audio to Google Cloud Storage");
  }

  const path = folder;
  const noteId = await createMediaNote(
    telegramId,
    path,
    filename,
    "audio",
    storageUrl,
    {
      fileId: fileInfo.fileId,
      fileSize: fileInfo.fileSize,
      mimeType: contentType,
      duration: message.audio?.duration,
    },
  );

  if (!noteId) {
    throw new Error("Failed to create audio note");
  }

  return {
    success: true,
    type: "audio",
    noteId,
    storageUrl,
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
