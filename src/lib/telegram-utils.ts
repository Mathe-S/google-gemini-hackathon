/**
 * Telegram message type definitions
 */
export interface TelegramUser {
  id: number;
  is_bot: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
}

export interface TelegramChat {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  type: "private" | "group" | "supergroup" | "channel";
}

export interface TelegramPhotoSize {
  file_id: string;
  file_unique_id: string;
  file_size: number;
  width: number;
  height: number;
}

export interface TelegramVoice {
  duration: number;
  mime_type: string;
  file_id: string;
  file_unique_id: string;
  file_size: number;
}

export interface TelegramDocument {
  file_id: string;
  file_unique_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

export interface TelegramAudio {
  file_id: string;
  file_unique_id: string;
  duration: number;
  mime_type?: string;
  file_size?: number;
  title?: string;
  performer?: string;
}

export interface TelegramMessage {
  message_id: number;
  from: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
  photo?: TelegramPhotoSize[];
  voice?: TelegramVoice;
  audio?: TelegramAudio;
  document?: TelegramDocument;
  entities?: Array<{
    offset: number;
    length: number;
    type: string;
  }>;
}

export interface TelegramUpdate {
  update_id: number;
  message: TelegramMessage;
}

export type MessageType = "text" | "photo" | "voice" | "audio" | "document" | "command" | "unknown";

/**
 * Parse a Telegram message and determine its type
 */
export function parseTelegramMessage(update: TelegramUpdate): {
  type: MessageType;
  telegramId: bigint;
  user: TelegramUser;
  message: TelegramMessage;
} {
  const message = update.message;
  const telegramId = BigInt(message.from.id);

  let type: MessageType = "unknown";

  if (message.text?.startsWith("/")) {
    type = "command";
  } else if (message.text) {
    type = "text";
  } else if (message.photo) {
    type = "photo";
  } else if (message.voice) {
    type = "voice";
  } else if (message.audio) {
    type = "audio";
  } else if (message.document) {
    type = "document";
  }

  return {
    type,
    telegramId,
    user: message.from,
    message,
  };
}

/**
 * Extract Telegram user ID from message
 */
export function getTelegramUserId(update: TelegramUpdate): bigint {
  return BigInt(update.message.from.id);
}

/**
 * Extract file information from photo message (returns largest photo)
 */
export function getLargestPhoto(message: TelegramMessage): TelegramPhotoSize | null {
  if (!message.photo || message.photo.length === 0) {
    return null;
  }

  // Return the largest photo by file_size
  return message.photo.reduce((largest, current) =>
    current.file_size > largest.file_size ? current : largest
  );
}

/**
 * Extract file information from any message type
 */
export function getTelegramFileInfo(message: TelegramMessage): {
  fileId: string;
  fileSize?: number;
  mimeType?: string;
  fileName?: string;
} | null {
  if (message.photo) {
    const photo = getLargestPhoto(message);
    if (photo) {
      return {
        fileId: photo.file_id,
        fileSize: photo.file_size,
        fileName: `photo_${Date.now()}.jpg`,
      };
    }
  }

  if (message.voice) {
    return {
      fileId: message.voice.file_id,
      fileSize: message.voice.file_size,
      mimeType: message.voice.mime_type,
      fileName: `voice_${Date.now()}.ogg`,
    };
  }

  if (message.audio) {
    return {
      fileId: message.audio.file_id,
      fileSize: message.audio.file_size,
      mimeType: message.audio.mime_type,
      fileName: message.audio.title ?? `audio_${Date.now()}.mp3`,
    };
  }

  if (message.document) {
    return {
      fileId: message.document.file_id,
      fileSize: message.document.file_size,
      mimeType: message.document.mime_type,
      fileName: message.document.file_name ?? `document_${Date.now()}.bin`,
    };
  }

  return null;
}

/**
 * Format date-based path for notes (e.g., "daily/2025/10/")
 */
export function formatDailyNotePath(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `daily/${year}/${month}/`;
}

/**
 * Format daily note name (e.g., "18.md")
 */
export function formatDailyNoteName(date: Date = new Date()): string {
  const day = date.getDate();
  return `${day}.md`;
}

/**
 * Format timestamp for note content
 */
export function formatTimestamp(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/**
 * Format folder path for media uploads based on date and type
 */
export function formatMediaPath(type: "photos" | "audio" | "files", date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${type}/${year}/${month}/`;
}

/**
 * Format voice message transcription for daily notes
 *
 * @param transcription - The transcribed text
 * @param duration - Voice message duration in seconds
 * @param audioUrl - URL to the audio file in GCS
 * @param timestamp - When the voice message was sent
 * @returns Formatted markdown text for daily note
 */
export function formatVoiceTranscription(
  transcription: string,
  duration: number,
  audioUrl: string,
  _timestamp: Date = new Date()
): string {
  const durationStr = duration >= 60
    ? `${Math.floor(duration / 60)}m ${duration % 60}s`
    : `${duration}s`;

  return `🎤 Voice Message (${durationStr})\n[Transcription]: ${transcription}\n[Audio]: ${audioUrl}`;
}
