/**
 * Auto-Capture System for New Person Registration
 * Captures multiple face samples over time for better recognition
 */

import { detectFaces, extractFaceImage } from "./face-detection";
import { addOrUpdatePerson } from "./face-database";
import { checkFaceQuality, checkLighting } from "./face-quality-check";
import { preprocessAuto } from "./image-preprocessing";

export interface CaptureProgress {
  current: number;
  total: number;
  status: "capturing" | "completed" | "failed";
  message?: string;
}

export interface CaptureResult {
  success: boolean;
  personId?: string;
  error?: string;
  capturedCount: number;
  wasUpdated?: boolean; // true if existing person was updated, false if new person was created
}

const DEFAULT_CAPTURE_COUNT = 5; // Increased from 5 for better quality
const CAPTURE_INTERVAL_MS = 700; // Increased from 600ms for better variety

/**
 * Capture multiple face samples from video for a person
 *
 * @param videoElement - The video element to capture from
 * @param personName - Name of the person being captured
 * @param options - Capture configuration
 * @param onProgress - Callback for progress updates
 * @returns Capture result with person ID
 */
export async function capturePersonSamples(
  videoElement: HTMLVideoElement,
  personName: string,
  options: {
    captureCount?: number;
    intervalMs?: number;
    minConfidence?: number;
    minQualityScore?: number;
    enablePreprocessing?: boolean;
  } = {},
  onProgress?: (progress: CaptureProgress) => void,
): Promise<CaptureResult> {
  const {
    captureCount = DEFAULT_CAPTURE_COUNT,
    intervalMs = CAPTURE_INTERVAL_MS,
    minConfidence = 0.65,
    minQualityScore = 60,
    enablePreprocessing = true,
  } = options;

  const capturedDescriptors: Float32Array[] = [];
  const capturedImages: string[] = [];
  let consecutiveFailures = 0;
  const MAX_CONSECUTIVE_FAILURES = 3;

  console.log(
    `[Auto-Capture] Starting capture for "${personName}" (${captureCount} samples)`,
  );

  // Helper to report progress
  const reportProgress = (
    current: number,
    status: CaptureProgress["status"],
    message?: string,
  ) => {
    const progress: CaptureProgress = {
      current,
      total: captureCount,
      status,
      message,
    };
    onProgress?.(progress);
  };

  try {
    // Give user a moment to get ready
    console.log("[Auto-Capture] Starting in 500ms...");
    await new Promise((resolve) => setTimeout(resolve, 500));

    for (let i = 0; i < captureCount; i++) {
      reportProgress(i, "capturing");

      // Wait for interval between captures
      if (i > 0) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }

      console.log(
        `[Auto-Capture] Attempting to capture sample ${i + 1}/${captureCount}`,
      );

      // Check if video is ready
      if (!isVideoReady(videoElement)) {
        console.error("[Auto-Capture] Video not ready");
        reportProgress(i, "failed", "Camera not ready. Please wait.");
        return {
          success: false,
          error: "Video element not ready",
          capturedCount: capturedDescriptors.length,
        };
      }

      // Preprocess frame if enabled
      const inputElement = enablePreprocessing
        ? preprocessAuto(videoElement)
        : videoElement;

      // Detect faces in current frame
      let faces;
      try {
        faces = await detectFaces(inputElement, {
          minConfidence,
          maxFaces: 1, // Only capture the primary face
        });
      } catch (error) {
        console.error("[Auto-Capture] Error during face detection:", error);
        consecutiveFailures++;

        if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          reportProgress(i, "failed", "Face detection error.");
          return {
            success: false,
            error: "Face detection failed",
            capturedCount: capturedDescriptors.length,
          };
        }

        // Retry this capture
        i--;
        await new Promise((resolve) => setTimeout(resolve, 300));
        continue;
      }

      if (faces.length === 0) {
        consecutiveFailures++;
        console.warn(
          `[Auto-Capture] No face detected (${consecutiveFailures}/${MAX_CONSECUTIVE_FAILURES})`,
        );

        if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          reportProgress(
            capturedDescriptors.length,
            "failed",
            "Face not detected. Please stay in frame.",
          );
          return {
            success: false,
            error: "Failed to detect face after multiple attempts",
            capturedCount: capturedDescriptors.length,
          };
        }

        // Retry this capture after a short delay
        i--;
        await new Promise((resolve) => setTimeout(resolve, 300));
        continue;
      }

      // Reset failure counter on success
      consecutiveFailures = 0;

      const face = faces[0]!;

      // Check face quality
      const quality = checkFaceQuality(face, videoElement);
      const lighting = checkLighting(videoElement, face);

      console.log(
        `[Auto-Capture] Quality check: score=${quality.score}, issues=${quality.issues.length}`,
      );

      // Validate quality
      if (!quality.isGoodQuality || quality.score < minQualityScore) {
        console.warn(
          `[Auto-Capture] Poor quality (score: ${quality.score}): ${quality.issues.join(", ")}`,
        );

        // Report the most important issue
        const primaryIssue = quality.issues[0] ?? "Quality below threshold";
        reportProgress(capturedDescriptors.length, "capturing", primaryIssue);

        // Retry this capture
        i--;
        await new Promise((resolve) => setTimeout(resolve, 500));
        continue;
      }

      // Check lighting
      if (!lighting.adequate) {
        console.warn(`[Auto-Capture] Poor lighting: ${lighting.message}`);
        reportProgress(
          capturedDescriptors.length,
          "capturing",
          lighting.message,
        );

        // Retry this capture
        i--;
        await new Promise((resolve) => setTimeout(resolve, 500));
        continue;
      }

      // Extract face image from original video (not preprocessed)
      const faceImage = extractFaceImage(videoElement, face.bbox, 0.2);

      // Store descriptor and image
      capturedDescriptors.push(face.descriptor);
      capturedImages.push(faceImage);

      console.log(
        `[Auto-Capture] ✓ Captured sample ${capturedDescriptors.length}/${captureCount} (quality: ${quality.score})`,
      );

      // Report actual progress with success message
      const successMessage =
        quality.score >= 80 ? "Excellent quality!" : "Good quality";
      reportProgress(capturedDescriptors.length, "capturing", successMessage);
    }

    // All samples captured successfully
    reportProgress(captureCount, "completed");

    // Save person to database (or update if exists)
    console.log(
      `[Auto-Capture] Saving person "${personName}" with ${capturedDescriptors.length} samples`,
    );

    const result = await addOrUpdatePerson(
      personName,
      capturedDescriptors,
      capturedImages,
    );

    if (result.isNew) {
      console.log(`[Auto-Capture] Created new person:`, result.person.id);
    } else {
      console.log(
        `[Auto-Capture] Updated existing person "${personName}" with ${capturedDescriptors.length} new samples`,
      );
    }

    return {
      success: true,
      personId: result.person.id,
      capturedCount: capturedDescriptors.length,
      wasUpdated: !result.isNew,
    };
  } catch (error) {
    console.error("[Auto-Capture] Error during capture:", error);
    reportProgress(capturedDescriptors.length, "failed", "Capture failed");

    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
      capturedCount: capturedDescriptors.length,
    };
  }
}

/**
 * Check if video is ready for capture
 */
export function isVideoReady(videoElement: HTMLVideoElement): boolean {
  return (
    videoElement.readyState === 4 &&
    videoElement.videoWidth > 0 &&
    videoElement.videoHeight > 0
  );
}

/**
 * Validate that a person name is acceptable
 */
export function validatePersonName(name: string): {
  valid: boolean;
  error?: string;
} {
  const trimmed = name.trim();

  if (trimmed.length === 0) {
    return { valid: false, error: "Name cannot be empty" };
  }

  if (trimmed.length < 2) {
    return { valid: false, error: "Name must be at least 2 characters" };
  }

  if (trimmed.length > 50) {
    return { valid: false, error: "Name must be less than 50 characters" };
  }

  return { valid: true };
}

/**
 * Estimate capture duration in seconds
 */
export function estimateCaptureDuration(
  captureCount: number = DEFAULT_CAPTURE_COUNT,
  intervalMs: number = CAPTURE_INTERVAL_MS,
): number {
  return Math.ceil((captureCount * intervalMs) / 1000);
}
