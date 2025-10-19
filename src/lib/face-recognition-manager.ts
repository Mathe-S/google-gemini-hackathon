/**
 * Face Recognition Manager
 * High-level API that combines face detection and database operations
 */

import {
  detectFaces,
  findBestMatch,
  extractFaceImage,
  type DetectedFace,
} from "./face-detection";
import {
  getAllPeople,
  addPendingUnknown,
  findSimilarPendingUnknown,
  updatePendingUnknownCount,
  personToFloat32Arrays,
  isDismissedPerson,
  type Person,
} from "./face-database";
import { preprocessAuto } from "./image-prepr";

/**
 * Recognition result for a detected face
 */
export interface RecognitionResult {
  face: DetectedFace;
  person: Person | null; // null if unknown
  confidence: number; // 0-1, higher is better
  isUnknown: boolean;
}

/**
 * Configuration for face recognition
 */
export interface RecognitionConfig {
  detectionMinConfidence: number; // Minimum confidence for face detection (0-1)
  matchThreshold: number; // Maximum distance for face matching (lower = stricter)
  unknownThreshold: number; // Threshold for grouping similar unknown faces
  maxFaces: number; // Maximum number of faces to detect
  enablePreprocessing?: boolean; // Enable image preprocessing for better quality
}

const DEFAULT_CONFIG: RecognitionConfig = {
  detectionMinConfidence: 0.65, // Increased from 0.5 for better quality
  matchThreshold: 0.55, // Decreased from 0.6 for better matching
  unknownThreshold: 0.35, // Stricter threshold to reduce duplicates (lower = stricter)
  maxFaces: 10,
  enablePreprocessing: true, // Enable by default
};

/**
 * Recognize faces in a video frame or image
 * Detects faces and matches them against known people in the database
 *
 * @param input - HTMLVideoElement, HTMLCanvasElement, or HTMLImageElement
 * @param config - Recognition configuration
 * @returns Array of recognition results
 */
export async function recognizeFaces(
  input: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  config: Partial<RecognitionConfig> = {},
): Promise<RecognitionResult[]> {
  const fullConfig = { ...DEFAULT_CONFIG, ...config };

  // Preprocess input if enabled and it's a video element
  const processedInput =
    fullConfig.enablePreprocessing && input instanceof HTMLVideoElement
      ? preprocessAuto(input)
      : input;

  // Detect faces in the input
  const detectedFaces = await detectFaces(processedInput, {
    minConfidence: fullConfig.detectionMinConfidence,
    maxFaces: fullConfig.maxFaces,
  });

  if (detectedFaces.length === 0) {
    return [];
  }

  // Get all known people from the database
  const people = await getAllPeople();

  // Process each detected face
  const results: RecognitionResult[] = [];

  for (const face of detectedFaces) {
    let matchedPerson: Person | null = null;
    let bestDistance = Infinity;

    // Try to match against each known person
    for (const person of people) {
      const personWithFloat32 = personToFloat32Arrays(person);

      // Find best match among all descriptors for this person
      const match = findBestMatch(
        face.descriptor,
        personWithFloat32.faceDescriptorsFloat32,
        fullConfig.matchThreshold,
      );

      if (match && match.distance < bestDistance) {
        bestDistance = match.distance;
        matchedPerson = person;
      }
    }

    results.push({
      face,
      person: matchedPerson,
      confidence: matchedPerson ? 1 - bestDistance : 0,
      isUnknown: matchedPerson === null,
    });
  }

  return results;
}

/**
 * Process unknown faces and add them to pending unknowns
 * Groups similar unknown faces together
 * Skips faces that have been permanently dismissed
 *
 * @param input - Source video/canvas element
 * @param unknownFaces - Array of unknown detection results
 */
export async function processUnknownFaces(
  input: HTMLVideoElement | HTMLCanvasElement,
  unknownFaces: RecognitionResult[],
): Promise<void> {
  for (const result of unknownFaces) {
    if (!result.isUnknown) continue;

    const { face } = result;

    try {
      // Check if this face has been permanently dismissed
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
      const isDismissed = await isDismissedPerson(
        face.descriptor,
        DEFAULT_CONFIG.unknownThreshold,
      );

      if (isDismissed) {
        // Skip this face - it's been permanently dismissed
        continue;
      }

      // Check if this unknown face is similar to any existing pending unknown
      const similarUnknownId = await findSimilarPendingUnknown(
        face.descriptor,
        DEFAULT_CONFIG.unknownThreshold,
      );

      if (similarUnknownId) {
        // Increment detection count for existing unknown
        await updatePendingUnknownCount(similarUnknownId);
      } else {
        // Add as new pending unknown
        const faceImage = extractFaceImage(input, face.bbox);
        await addPendingUnknown(face.descriptor, faceImage);
      }
    } catch (error) {
      // Log error but continue processing other faces
      console.error("[FaceRecognition] Error processing unknown face:", error);
    }
  }
}

/**
 * Recognize faces and automatically process unknowns
 * This is the main function to use in the camera loop
 *
 * @param input - Video element or canvas
 * @param config - Recognition configuration
 * @param onUnknownsProcessed - Optional callback when unknown faces are saved to database
 * @returns Recognition results
 */
export async function recognizeAndProcessFaces(
  input: HTMLVideoElement | HTMLCanvasElement,
  config: Partial<RecognitionConfig> = {},
  onUnknownsProcessed?: () => void,
): Promise<RecognitionResult[]> {
  const results = await recognizeFaces(input, config);

  // Process unknown faces in the background to avoid blocking
  // Call callback after database writes complete
  const unknownFaces = results.filter((r) => r.isUnknown);

  if (unknownFaces.length > 0) {
    void processUnknownFaces(input, unknownFaces).then(() => {
      // Notify after database writes complete
      onUnknownsProcessed?.();
    });
  }

  return results;
}

/**
 * Get recognition statistics
 */
export interface RecognitionStats {
  totalFaces: number;
  knownFaces: number;
  unknownFaces: number;
  averageConfidence: number;
}

export function getRecognitionStats(
  results: RecognitionResult[],
): RecognitionStats {
  const totalFaces = results.length;
  const knownFaces = results.filter((r) => !r.isUnknown).length;
  const unknownFaces = results.filter((r) => r.isUnknown).length;
  const averageConfidence =
    results.length > 0
      ? results.reduce((sum, r) => sum + r.confidence, 0) / results.length
      : 0;

  return {
    totalFaces,
    knownFaces,
    unknownFaces,
    averageConfidence,
  };
}

/**
 * Format a recognition result as a display string
 */
export function formatRecognitionResult(result: RecognitionResult): string {
  if (result.isUnknown) {
    return `Unknown (${(result.face.confidence * 100).toFixed(0)}%)`;
  }

  const confidencePercent = (result.confidence * 100).toFixed(0);
  return `${result.person!.name} (${confidencePercent}%)`;
}
