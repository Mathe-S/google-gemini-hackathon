import { Storage } from "@google-cloud/storage";
import { env } from "~/env";

let storageClient: Storage | null = null;

/**
 * Initialize Google Cloud Storage client
 * Returns null if credentials are not configured
 */
function getStorageClient(): Storage | null {
  if (!env.GOOGLE_CLOUD_STORAGE_CREDENTIALS || !env.GOOGLE_CLOUD_PROJECT_ID) {
    console.warn("Google Cloud Storage credentials not configured");
    return null;
  }

  if (!storageClient) {
    try {
      const credentials = JSON.parse(env.GOOGLE_CLOUD_STORAGE_CREDENTIALS) as Record<string, unknown>;
      storageClient = new Storage({
        projectId: env.GOOGLE_CLOUD_PROJECT_ID,
        credentials,
      });
    } catch (error) {
      console.error("Failed to initialize Google Cloud Storage client:", error);
      return null;
    }
  }

  return storageClient;
}

/**
 * Upload a file to Google Cloud Storage
 * @param buffer - File buffer to upload
 * @param filename - Name of the file
 * @param folder - Folder path in the bucket (e.g., "photos/2025/10/")
 * @param contentType - MIME type of the file
 * @returns Public URL of the uploaded file or null if upload fails
 */
export async function uploadFile(
  buffer: Buffer,
  filename: string,
  folder: string,
  contentType?: string,
): Promise<string | null> {
  const client = getStorageClient();
  if (!client || !env.GOOGLE_CLOUD_STORAGE_BUCKET) {
    console.error("Google Cloud Storage not configured");
    return null;
  }

  try {
    const bucket = client.bucket(env.GOOGLE_CLOUD_STORAGE_BUCKET);
    const destination = `${folder}${filename}`;
    const file = bucket.file(destination);

    await file.save(buffer, {
      contentType,
      metadata: {
        cacheControl: "public, max-age=31536000",
      },
      // Don't use makePublic() with uniform bucket-level access
      // Instead, configure bucket-level IAM permissions:
      // gsutil iam ch allUsers:objectViewer gs://YOUR_BUCKET_NAME
    });

    // Return public URL
    return `https://storage.googleapis.com/${env.GOOGLE_CLOUD_STORAGE_BUCKET}/${destination}`;
  } catch (error) {
    console.error("Failed to upload file to Google Cloud Storage:", error);
    return null;
  }
}

/**
 * Generate a unique filename with timestamp
 * @param originalName - Original filename
 * @param telegramId - Telegram user ID
 * @returns Unique filename
 */
export function generateUniqueFilename(
  originalName: string,
  telegramId: bigint,
): string {
  const timestamp = Date.now();
  const extension = originalName.split(".").pop() ?? "bin";
  return `${telegramId}_${timestamp}.${extension}`;
}
