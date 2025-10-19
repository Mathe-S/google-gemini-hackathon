/**
 * Face Quality Assessment
 * Validates face detection quality for better recognition accuracy
 */

import { type DetectedFace } from "./face-detection";

export interface QualityMetrics {
  isGoodQuality: boolean;
  score: number;
  issues: string[];
  warnings: string[];
}

export interface QualityConfig {
  minSize: number;
  maxFaceRatio: number;
  minConfidence: number;
  maxCenterOffset: number;
  minAspectRatio: number;
  maxAspectRatio: number;
}

const DEFAULT_CONFIG: QualityConfig = {
  minSize: 80, // Minimum face size in pixels
  maxFaceRatio: 0.6, // Maximum face area ratio (60% of frame)
  minConfidence: 0.7, // Minimum detection confidence
  maxCenterOffset: 0.3, // Maximum offset from center (30%)
  minAspectRatio: 0.7, // Minimum width/height ratio
  maxAspectRatio: 1.4, // Maximum width/height ratio
};

/**
 * Check face quality for recognition
 * Returns quality metrics with score and issues
 */
export function checkFaceQuality(
  face: DetectedFace,
  videoElement: HTMLVideoElement,
  config: Partial<QualityConfig> = {},
): QualityMetrics {
  const fullConfig = { ...DEFAULT_CONFIG, ...config };
  const issues: string[] = [];
  const warnings: string[] = [];
  let score = 100;

  // 1. Check face size (should be at least minSize pixels)
  if (
    face.bbox.width < fullConfig.minSize ||
    face.bbox.height < fullConfig.minSize
  ) {
    issues.push("Face too small - move closer to camera");
    score -= 30;
  } else if (
    face.bbox.width < fullConfig.minSize * 1.2 ||
    face.bbox.height < fullConfig.minSize * 1.2
  ) {
    warnings.push("Face could be larger for better quality");
    score -= 10;
  }

  // 2. Check if face is too close (fills too much of frame)
  const frameArea = videoElement.videoWidth * videoElement.videoHeight;
  const faceArea = face.bbox.width * face.bbox.height;
  const faceRatio = faceArea / frameArea;

  if (faceRatio > fullConfig.maxFaceRatio) {
    issues.push("Face too close - move back from camera");
    score -= 20;
  } else if (faceRatio > fullConfig.maxFaceRatio * 0.85) {
    warnings.push("Face is quite close - consider moving back slightly");
    score -= 5;
  }

  // 3. Check detection confidence
  if (face.confidence < fullConfig.minConfidence) {
    issues.push("Low confidence - improve lighting or position");
    score -= 25;
  } else if (face.confidence < fullConfig.minConfidence + 0.1) {
    warnings.push("Detection confidence could be better");
    score -= 10;
  }

  // 4. Check if face is centered (within middle portion of frame)
  const centerX = face.bbox.x + face.bbox.width / 2;
  const centerY = face.bbox.y + face.bbox.height / 2;
  const frameCenterX = videoElement.videoWidth / 2;
  const frameCenterY = videoElement.videoHeight / 2;

  const xOffset = Math.abs(centerX - frameCenterX) / videoElement.videoWidth;
  const yOffset = Math.abs(centerY - frameCenterY) / videoElement.videoHeight;

  if (
    xOffset > fullConfig.maxCenterOffset ||
    yOffset > fullConfig.maxCenterOffset
  ) {
    issues.push("Face not centered - position yourself in center");
    score -= 15;
  } else if (
    xOffset > fullConfig.maxCenterOffset * 0.7 ||
    yOffset > fullConfig.maxCenterOffset * 0.7
  ) {
    warnings.push("Face slightly off-center");
    score -= 5;
  }

  // 5. Check aspect ratio (face should be roughly square)
  const aspectRatio = face.bbox.width / face.bbox.height;
  if (
    aspectRatio < fullConfig.minAspectRatio ||
    aspectRatio > fullConfig.maxAspectRatio
  ) {
    issues.push("Face angle issue - look straight at camera");
    score -= 20;
  } else if (
    aspectRatio < fullConfig.minAspectRatio + 0.1 ||
    aspectRatio > fullConfig.maxAspectRatio - 0.1
  ) {
    warnings.push("Slight angle detected");
    score -= 5;
  }

  // 6. Check for face boundaries (ensure face is fully in frame)
  const margin = 10; // pixels
  if (
    face.bbox.x < margin ||
    face.bbox.y < margin ||
    face.bbox.x + face.bbox.width > videoElement.videoWidth - margin ||
    face.bbox.y + face.bbox.height > videoElement.videoHeight - margin
  ) {
    issues.push("Face partially cut off - ensure full face is visible");
    score -= 20;
  }

  // Determine if quality is good enough
  const isGoodQuality = score >= 60 && issues.length === 0;

  return {
    isGoodQuality,
    score: Math.max(0, Math.min(100, score)),
    issues,
    warnings,
  };
}

/**
 * Check lighting conditions
 */
export function checkLighting(
  videoElement: HTMLVideoElement,
  face: DetectedFace,
): { adequate: boolean; brightness: number; message?: string } {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return { adequate: true, brightness: 128 }; // Default to OK
  }

  // Extract face region
  canvas.width = Math.floor(face.bbox.width);
  canvas.height = Math.floor(face.bbox.height);

  try {
    ctx.drawImage(
      videoElement,
      Math.floor(face.bbox.x),
      Math.floor(face.bbox.y),
      Math.floor(face.bbox.width),
      Math.floor(face.bbox.height),
      0,
      0,
      canvas.width,
      canvas.height,
    );

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Calculate average brightness using perceived brightness formula
    let totalBrightness = 0;
    for (let i = 0; i < data.length; i += 4) {
      totalBrightness +=
        0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
    }

    const avgBrightness = totalBrightness / (data.length / 4);

    // Ideal range: 80-180
    if (avgBrightness < 80) {
      return {
        adequate: false,
        brightness: avgBrightness,
        message: "Too dark - add more light or move to brighter area",
      };
    } else if (avgBrightness > 180) {
      return {
        adequate: false,
        brightness: avgBrightness,
        message:
          "Too bright - reduce light or move away from direct light source",
      };
    }

    return { adequate: true, brightness: avgBrightness };
  } catch (error) {
    console.error("[Quality Check] Error checking lighting:", error);
    return { adequate: true, brightness: 128 }; // Default to OK on error
  }
}

/**
 * Get quality score color for UI display
 */
export function getQualityScoreColor(score: number): string {
  if (score >= 80) return "text-green-600";
  if (score >= 60) return "text-yellow-600";
  if (score >= 40) return "text-orange-600";
  return "text-red-600";
}

/**
 * Get quality level description
 */
export function getQualityLevel(score: number): string {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Good";
  if (score >= 60) return "Acceptable";
  if (score >= 40) return "Poor";
  return "Very Poor";
}

/**
 * Format quality issues for display
 */
export function formatQualityIssues(metrics: QualityMetrics): string {
  if (metrics.isGoodQuality) {
    return "Quality is good";
  }

  const allIssues = [...metrics.issues, ...metrics.warnings];
  return allIssues.join(". ");
}
