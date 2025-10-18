/**
 * Face Detection and Recognition Core Module
 * Uses face-api.js for face detection, landmark detection, and face recognition
 */

import * as faceapi from "face-api.js";

// Model loading state
let modelsLoaded = false;
let isLoadingModels = false;

/**
 * Load all required face-api.js models
 * Models are loaded from the /models directory in public folder
 *
 * Models used:
 * - SSD MobileNet V1: Fast face detection
 * - Face Landmark 68: 68-point facial landmarks
 * - Face Recognition: Generates 128D face descriptors
 */
export async function loadFaceDetectionModels(): Promise<void> {
  if (modelsLoaded) {
    console.log("[Face Detection] Models already loaded");
    return;
  }

  if (isLoadingModels) {
    console.log("[Face Detection] Models are currently loading, waiting...");
    // Wait for models to finish loading
    while (isLoadingModels) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return;
  }

  try {
    isLoadingModels = true;
    console.log("[Face Detection] Loading models...");

    const MODEL_URL = "/models";

    // Load models in parallel for better performance
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);

    modelsLoaded = true;
    console.log("[Face Detection] All models loaded successfully");
  } catch (error) {
    console.error("[Face Detection] Error loading models:", error);
    throw new Error(
      "Failed to load face detection models. Please ensure model files are in the /public/models directory.",
    );
  } finally {
    isLoadingModels = false;
  }
}

/**
 * Check if models are loaded
 */
export function areModelsLoaded(): boolean {
  return modelsLoaded;
}

/**
 * Detected face with bounding box and descriptor
 */
export interface DetectedFace {
  id: string; // Unique ID for this detection
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  descriptor: Float32Array; // 128D face embedding
  confidence: number; // Detection confidence (0-1)
  landmarks?: faceapi.FaceLandmarks68;
}

/**
 * Detect faces in a video element or canvas
 * Returns array of detected faces with their descriptors
 *
 * @param input - HTMLVideoElement, HTMLCanvasElement, or HTMLImageElement
 * @param options - Detection options
 * @returns Array of detected faces
 */
export async function detectFaces(
  input: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  options: {
    minConfidence?: number;
    maxFaces?: number;
  } = {},
): Promise<DetectedFace[]> {
  if (!modelsLoaded) {
    throw new Error(
      "Face detection models not loaded. Call loadFaceDetectionModels() first.",
    );
  }

  const { minConfidence = 0.5, maxFaces = 10 } = options;

  try {
    // Detect faces with landmarks and descriptors
    const detections = await faceapi
      .detectAllFaces(
        input,
        new faceapi.SsdMobilenetv1Options({ minConfidence }),
      )
      .withFaceLandmarks()
      .withFaceDescriptors();

    // Convert to our DetectedFace format
    const faces: DetectedFace[] = detections
      .slice(0, maxFaces)
      .map((detection, index) => {
        const box = detection.detection.box;
        return {
          id: `face-${Date.now()}-${index}`,
          bbox: {
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
          },
          descriptor: detection.descriptor,
          confidence: detection.detection.score,
          landmarks: detection.landmarks,
        };
      });

    return faces;
  } catch (error) {
    console.error("[Face Detection] Error detecting faces:", error);
    return [];
  }
}

/**
 * Extract face image from video/canvas using bounding box
 * Returns a base64 encoded image of the cropped face
 *
 * @param input - Source element
 * @param bbox - Bounding box coordinates
 * @param padding - Extra padding around face (default 0.2 = 20%)
 * @returns Base64 encoded image
 */
export function extractFaceImage(
  input: HTMLVideoElement | HTMLCanvasElement,
  bbox: { x: number; y: number; width: number; height: number },
  padding: number = 0.2,
): string {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not get canvas context");
  }

  // Add padding
  const paddingX = bbox.width * padding;
  const paddingY = bbox.height * padding;

  const x = Math.max(0, bbox.x - paddingX);
  const y = Math.max(0, bbox.y - paddingY);
  const width = bbox.width + paddingX * 2;
  const height = bbox.height + paddingY * 2;

  // Set canvas size to cropped dimensions
  canvas.width = width;
  canvas.height = height;

  // Draw the cropped face
  ctx.drawImage(input, x, y, width, height, 0, 0, width, height);

  // Return as base64
  return canvas.toDataURL("image/jpeg", 0.95);
}

/**
 * Calculate Euclidean distance between two face descriptors
 * Lower distance = more similar faces
 *
 * @param descriptor1 - First face descriptor
 * @param descriptor2 - Second face descriptor
 * @returns Distance value (0-1 typically, lower is better match)
 */
export function calculateDistance(
  descriptor1: Float32Array,
  descriptor2: Float32Array,
): number {
  return faceapi.euclideanDistance(descriptor1, descriptor2);
}

/**
 * Compare a face descriptor against multiple known descriptors
 * Returns the best match if distance is below threshold
 *
 * @param descriptor - Face descriptor to match
 * @param knownDescriptors - Array of known face descriptors
 * @param threshold - Maximum distance for a match (default 0.6)
 * @returns Match index and distance, or null if no match
 */
export function findBestMatch(
  descriptor: Float32Array,
  knownDescriptors: Float32Array[],
  threshold: number = 0.6,
): { index: number; distance: number } | null {
  if (knownDescriptors.length === 0) {
    return null;
  }

  let bestMatch: { index: number; distance: number } | null = null;

  for (let i = 0; i < knownDescriptors.length; i++) {
    const distance = calculateDistance(descriptor, knownDescriptors[i]);

    if (distance < threshold) {
      if (!bestMatch || distance < bestMatch.distance) {
        bestMatch = { index: i, distance };
      }
    }
  }

  return bestMatch;
}

/**
 * Draw face bounding boxes and labels on a canvas
 *
 * @param canvas - Canvas to draw on
 * @param faces - Array of detected faces
 * @param labels - Optional labels for each face
 */
export function drawFaceBoxes(
  canvas: HTMLCanvasElement,
  faces: DetectedFace[],
  labels?: (string | null)[],
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  faces.forEach((face, index) => {
    const { bbox, confidence } = face;
    const label = labels?.[index];

    // Draw bounding box
    ctx.strokeStyle = label ? "#00ff00" : "#ff0000";
    ctx.lineWidth = 3;
    ctx.strokeRect(bbox.x, bbox.y, bbox.width, bbox.height);

    // Draw label if provided
    if (label) {
      ctx.fillStyle = "#00ff00";
      ctx.font = "16px Arial";
      const text = `${label} (${(confidence * 100).toFixed(0)}%)`;
      const textMetrics = ctx.measureText(text);
      const textHeight = 20;

      // Draw background for text
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.fillRect(
        bbox.x,
        bbox.y - textHeight - 5,
        textMetrics.width + 10,
        textHeight + 5,
      );

      // Draw text
      ctx.fillStyle = "#00ff00";
      ctx.fillText(text, bbox.x + 5, bbox.y - 10);
    }
  });
}
