import { env } from "~/env";

interface TelegramFile {
  file_id: string;
  file_unique_id: string;
  file_size?: number;
  file_path?: string;
}

interface TelegramFileResponse {
  ok: boolean;
  result?: TelegramFile;
  description?: string;
}

/**
 * Download a file from Telegram using the Bot API
 * @param fileId - Telegram file_id
 * @returns File buffer or null if download fails
 */
export async function downloadTelegramFile(
  fileId: string,
): Promise<Buffer | null> {
  if (!env.TELEGRAM_BOT_TOKEN) {
    console.error("TELEGRAM_BOT_TOKEN not configured");
    return null;
  }

  try {
    // Step 1: Get file path from Telegram API
    const fileInfoUrl = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getFile?file_id=${fileId}`;
    const fileInfoResponse = await fetch(fileInfoUrl);
    const fileInfo = (await fileInfoResponse.json()) as TelegramFileResponse;

    if (!fileInfo.ok || !fileInfo.result?.file_path) {
      console.error("Failed to get file info from Telegram:", fileInfo.description);
      return null;
    }

    // Step 2: Download the file
    const fileUrl = `https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${fileInfo.result.file_path}`;
    const fileResponse = await fetch(fileUrl);

    if (!fileResponse.ok) {
      console.error("Failed to download file from Telegram:", fileResponse.statusText);
      return null;
    }

    // Convert to buffer
    const arrayBuffer = await fileResponse.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (error) {
    console.error("Error downloading file from Telegram:", error);
    return null;
  }
}

/**
 * Send a message to a Telegram user
 * @param chatId - Telegram chat ID
 * @param text - Message text
 * @returns Success status
 */
export async function sendTelegramMessage(
  chatId: number | bigint,
  text: string,
): Promise<boolean> {
  if (!env.TELEGRAM_BOT_TOKEN) {
    console.error("TELEGRAM_BOT_TOKEN not configured");
    return false;
  }

  try {
    const url = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId.toString(),
        text,
      }),
    });

    const data = (await response.json()) as { ok: boolean };
    return data.ok;
  } catch (error) {
    console.error("Error sending Telegram message:", error);
    return false;
  }
}
