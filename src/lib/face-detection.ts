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
  padding = 0.2,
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
  threshold = 0.6,
): { index: number; distance: number } | null {
  if (knownDescriptors.length === 0) {
    return null;
  }

  let bestMatch: { index: number; distance: number } | null = null;

  for (let i = 0; i < knownDescriptors.length; i++) {
    const knownDescriptor = knownDescriptors[i];
    if (!knownDescriptor) continue;

    const distance = calculateDistance(descriptor, knownDescriptor);

    if (distance < threshold) {
      if (!bestMatch || distance < bestMatch.distance) {
        bestMatch = { index: i, distance };
      }
    }
  }

  return bestMatch;
}

/**
 * Person info for overlay display
 */
export interface PersonInfo {
  name: string;
  role?: string;
  company?: string;
  email?: string;
  phone?: string;
  notes?: string;
  confidence: number;
  isUnknown: boolean;
}

/**
 * Draw face bounding boxes and labels on a canvas with modern styling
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
    const isRecognized = label && !label.includes("Unknown");

    // Modern color scheme
    const colors = isRecognized
      ? {
          primary: "#3b82f6", // Blue-500
          secondary: "#60a5fa", // Blue-400
          text: "#ffffff",
          background: "rgba(59, 130, 246, 0.95)", // Blue with opacity
          glow: "rgba(59, 130, 246, 0.3)",
        }
      : {
          primary: "#f59e0b", // Amber-500
          secondary: "#fbbf24", // Amber-400
          text: "#ffffff",
          background: "rgba(245, 158, 11, 0.95)", // Amber with opacity
          glow: "rgba(245, 158, 11, 0.3)",
        };

    // Draw glow effect
    ctx.shadowColor = colors.glow;
    ctx.shadowBlur = 15;

    // Draw rounded bounding box
    const cornerRadius = 12;
    ctx.strokeStyle = colors.primary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bbox.x + cornerRadius, bbox.y);
    ctx.lineTo(bbox.x + bbox.width - cornerRadius, bbox.y);
    ctx.quadraticCurveTo(
      bbox.x + bbox.width,
      bbox.y,
      bbox.x + bbox.width,
      bbox.y + cornerRadius,
    );
    ctx.lineTo(bbox.x + bbox.width, bbox.y + bbox.height - cornerRadius);
    ctx.quadraticCurveTo(
      bbox.x + bbox.width,
      bbox.y + bbox.height,
      bbox.x + bbox.width - cornerRadius,
      bbox.y + bbox.height,
    );
    ctx.lineTo(bbox.x + cornerRadius, bbox.y + bbox.height);
    ctx.quadraticCurveTo(
      bbox.x,
      bbox.y + bbox.height,
      bbox.x,
      bbox.y + bbox.height - cornerRadius,
    );
    ctx.lineTo(bbox.x, bbox.y + cornerRadius);
    ctx.quadraticCurveTo(bbox.x, bbox.y, bbox.x + cornerRadius, bbox.y);
    ctx.closePath();
    ctx.stroke();

    // Reset shadow
    ctx.shadowBlur = 0;

    // Draw corner accents (small L shapes in corners)
    const accentLength = 20;
    const accentWidth = 4;
    ctx.strokeStyle = colors.secondary;
    ctx.lineWidth = accentWidth;
    ctx.lineCap = "round";

    // Top-left corner
    ctx.beginPath();
    ctx.moveTo(bbox.x, bbox.y + accentLength);
    ctx.lineTo(bbox.x, bbox.y);
    ctx.lineTo(bbox.x + accentLength, bbox.y);
    ctx.stroke();

    // Top-right corner
    ctx.beginPath();
    ctx.moveTo(bbox.x + bbox.width - accentLength, bbox.y);
    ctx.lineTo(bbox.x + bbox.width, bbox.y);
    ctx.lineTo(bbox.x + bbox.width, bbox.y + accentLength);
    ctx.stroke();

    // Bottom-left corner
    ctx.beginPath();
    ctx.moveTo(bbox.x, bbox.y + bbox.height - accentLength);
    ctx.lineTo(bbox.x, bbox.y + bbox.height);
    ctx.lineTo(bbox.x + accentLength, bbox.y + bbox.height);
    ctx.stroke();

    // Bottom-right corner
    ctx.beginPath();
    ctx.moveTo(bbox.x + bbox.width - accentLength, bbox.y + bbox.height);
    ctx.lineTo(bbox.x + bbox.width, bbox.y + bbox.height);
    ctx.lineTo(bbox.x + bbox.width, bbox.y + bbox.height - accentLength);
    ctx.stroke();

    // Draw label if provided
    if (label) {
      // Use better font
      ctx.font =
        "bold 18px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";

      // Name text
      const nameText = label;
      const nameMetrics = ctx.measureText(nameText);

      // Confidence badge
      const confidenceText = `${(confidence * 100).toFixed(0)}%`;
      ctx.font =
        "600 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
      const confidenceMetrics = ctx.measureText(confidenceText);

      const padding = 12;
      const badgePadding = 8;
      const gap = 10;
      const labelHeight = 40;
      const badgeWidth = confidenceMetrics.width + badgePadding * 2;
      const badgeHeight = 24;

      // Calculate label position (above the box)
      const labelY = bbox.y - labelHeight - 5;
      const totalWidth = nameMetrics.width + padding * 2 + gap + badgeWidth;

      // Draw label background with gradient
      const gradient = ctx.createLinearGradient(
        bbox.x,
        labelY,
        bbox.x,
        labelY + labelHeight,
      );
      gradient.addColorStop(0, colors.background);
      gradient.addColorStop(1, colors.background.replace("0.95", "0.85"));

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(bbox.x + cornerRadius, labelY);
      ctx.lineTo(bbox.x + totalWidth - cornerRadius, labelY);
      ctx.quadraticCurveTo(
        bbox.x + totalWidth,
        labelY,
        bbox.x + totalWidth,
        labelY + cornerRadius,
      );
      ctx.lineTo(bbox.x + totalWidth, labelY + labelHeight - cornerRadius);
      ctx.quadraticCurveTo(
        bbox.x + totalWidth,
        labelY + labelHeight,
        bbox.x + totalWidth - cornerRadius,
        labelY + labelHeight,
      );
      ctx.lineTo(bbox.x + cornerRadius, labelY + labelHeight);
      ctx.quadraticCurveTo(
        bbox.x,
        labelY + labelHeight,
        bbox.x,
        labelY + labelHeight - cornerRadius,
      );
      ctx.lineTo(bbox.x, labelY + cornerRadius);
      ctx.quadraticCurveTo(bbox.x, labelY, bbox.x + cornerRadius, labelY);
      ctx.closePath();
      ctx.fill();

      // Draw name text
      ctx.font =
        "bold 18px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = colors.text;
      ctx.fillText(nameText, bbox.x + padding, labelY + 25);

      // Draw confidence badge
      const badgeX = bbox.x + padding + nameMetrics.width + gap;
      const badgeY = labelY + (labelHeight - badgeHeight) / 2;

      // Badge background
      ctx.fillStyle = isRecognized
        ? "rgba(16, 185, 129, 0.9)"
        : "rgba(251, 191, 36, 0.9)";
      ctx.beginPath();
      ctx.moveTo(badgeX + 8, badgeY);
      ctx.lineTo(badgeX + badgeWidth - 8, badgeY);
      ctx.quadraticCurveTo(
        badgeX + badgeWidth,
        badgeY,
        badgeX + badgeWidth,
        badgeY + 8,
      );
      ctx.lineTo(badgeX + badgeWidth, badgeY + badgeHeight - 8);
      ctx.quadraticCurveTo(
        badgeX + badgeWidth,
        badgeY + badgeHeight,
        badgeX + badgeWidth - 8,
        badgeY + badgeHeight,
      );
      ctx.lineTo(badgeX + 8, badgeY + badgeHeight);
      ctx.quadraticCurveTo(
        badgeX,
        badgeY + badgeHeight,
        badgeX,
        badgeY + badgeHeight - 8,
      );
      ctx.lineTo(badgeX, badgeY + 8);
      ctx.quadraticCurveTo(badgeX, badgeY, badgeX + 8, badgeY);
      ctx.closePath();
      ctx.fill();

      // Badge text
      ctx.font =
        "600 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(confidenceText, badgeX + badgePadding, badgeY + 17);

      // Draw status indicator dot
      const dotRadius = 4;
      const dotX = bbox.x + totalWidth - padding;
      const dotY = labelY + labelHeight / 2;

      ctx.beginPath();
      ctx.arc(dotX, dotY, dotRadius, 0, Math.PI * 2);
      ctx.fillStyle = isRecognized ? "#10b981" : "#fbbf24";
      ctx.fill();
    }
  });
}

/**
 * Draw person info cards next to faces (without bounding boxes)
 *
 * @param canvas - Canvas to draw on
 * @param faces - Array of detected faces
 * @param personsInfo - Array of person information for each face
 */
export function drawPersonInfoCards(
  canvas: HTMLCanvasElement,
  faces: DetectedFace[],
  personsInfo: (PersonInfo | null)[],
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  faces.forEach((face, index) => {
    const { bbox } = face;
    const personInfo = personsInfo[index];

    if (!personInfo) return;

    const isRecognized = !personInfo.isUnknown;

    // Card styling
    const colors = isRecognized
      ? {
          primary: "#3b82f6", // Blue-500
          background: "rgba(255, 255, 255, 0.98)",
          headerBg: "rgba(59, 130, 246, 0.95)",
          text: "#1f2937", // Gray-800
          textLight: "#6b7280", // Gray-500
          badge: "#10b981", // Green-500
          border: "#e5e7eb", // Gray-200
        }
      : {
          primary: "#f59e0b", // Amber-500
          background: "rgba(255, 255, 255, 0.98)",
          headerBg: "rgba(245, 158, 11, 0.95)",
          text: "#1f2937",
          textLight: "#6b7280",
          badge: "#fbbf24", // Amber-400
          border: "#e5e7eb",
        };

    // Card dimensions and positioning
    const cardPadding = 16;
    const lineHeight = 24;
    const headerHeight = 60;
    const cardRadius = 12;

    // Calculate card position (to the right of face with some offset)
    const offsetX = 20;
    const cardX = bbox.x + bbox.width + offsetX;
    let cardY = bbox.y;

    // Build card content
    const lines: Array<{ icon: string; text: string; type: string }> = [];

    if (personInfo.role) {
      lines.push({ icon: "💼", text: personInfo.role, type: "role" });
    }
    if (personInfo.company) {
      lines.push({ icon: "🏢", text: personInfo.company, type: "company" });
    }
    if (personInfo.email) {
      lines.push({ icon: "📧", text: personInfo.email, type: "email" });
    }
    if (personInfo.phone) {
      lines.push({ icon: "📱", text: personInfo.phone, type: "phone" });
    }
    if (personInfo.notes) {
      lines.push({ icon: "📝", text: personInfo.notes, type: "notes" });
    }

    // Calculate card dimensions
    const maxLineWidth = 280;
    const cardWidth = maxLineWidth + cardPadding * 2;
    const contentHeight =
      lines.length > 0 ? lines.length * lineHeight + cardPadding : 0;
    const cardHeight = headerHeight + contentHeight + cardPadding;

    // Adjust Y position if card would go off bottom of canvas
    if (cardY + cardHeight > canvas.height) {
      cardY = canvas.height - cardHeight - 10;
    }
    if (cardY < 10) {
      cardY = 10;
    }

    // Draw card shadow
    ctx.shadowColor = "rgba(0, 0, 0, 0.1)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;

    // Draw card background
    ctx.fillStyle = colors.background;
    ctx.beginPath();
    ctx.moveTo(cardX + cardRadius, cardY);
    ctx.lineTo(cardX + cardWidth - cardRadius, cardY);
    ctx.quadraticCurveTo(
      cardX + cardWidth,
      cardY,
      cardX + cardWidth,
      cardY + cardRadius,
    );
    ctx.lineTo(cardX + cardWidth, cardY + cardHeight - cardRadius);
    ctx.quadraticCurveTo(
      cardX + cardWidth,
      cardY + cardHeight,
      cardX + cardWidth - cardRadius,
      cardY + cardHeight,
    );
    ctx.lineTo(cardX + cardRadius, cardY + cardHeight);
    ctx.quadraticCurveTo(
      cardX,
      cardY + cardHeight,
      cardX,
      cardY + cardHeight - cardRadius,
    );
    ctx.lineTo(cardX, cardY + cardRadius);
    ctx.quadraticCurveTo(cardX, cardY, cardX + cardRadius, cardY);
    ctx.closePath();
    ctx.fill();

    // Reset shadow
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Draw card border
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Draw header background
    const gradient = ctx.createLinearGradient(
      cardX,
      cardY,
      cardX,
      cardY + headerHeight,
    );
    gradient.addColorStop(0, colors.headerBg);
    gradient.addColorStop(1, colors.headerBg.replace("0.95", "0.85"));

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(cardX + cardRadius, cardY);
    ctx.lineTo(cardX + cardWidth - cardRadius, cardY);
    ctx.quadraticCurveTo(
      cardX + cardWidth,
      cardY,
      cardX + cardWidth,
      cardY + cardRadius,
    );
    ctx.lineTo(cardX + cardWidth, cardY + headerHeight);
    ctx.lineTo(cardX, cardY + headerHeight);
    ctx.lineTo(cardX, cardY + cardRadius);
    ctx.quadraticCurveTo(cardX, cardY, cardX + cardRadius, cardY);
    ctx.closePath();
    ctx.fill();

    // Draw name
    ctx.font =
      "bold 20px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    const nameMetrics = ctx.measureText(personInfo.name);
    ctx.fillText(personInfo.name, cardX + cardPadding, cardY + 32);

    // Draw confidence badge next to name
    const confidenceText = `${(personInfo.confidence * 100).toFixed(0)}%`;
    ctx.font =
      "600 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
    const badgeMetrics = ctx.measureText(confidenceText);
    const badgeWidth = badgeMetrics.width + 16;
    const badgeHeight = 22;
    const badgeX = cardX + cardPadding + nameMetrics.width + 10; // Position next to name
    const badgeY = cardY + 18; // Align with name vertically

    // Badge background
    ctx.fillStyle = colors.badge;
    ctx.beginPath();
    ctx.moveTo(badgeX + 6, badgeY);
    ctx.lineTo(badgeX + badgeWidth - 6, badgeY);
    ctx.quadraticCurveTo(
      badgeX + badgeWidth,
      badgeY,
      badgeX + badgeWidth,
      badgeY + 6,
    );
    ctx.lineTo(badgeX + badgeWidth, badgeY + badgeHeight - 6);
    ctx.quadraticCurveTo(
      badgeX + badgeWidth,
      badgeY + badgeHeight,
      badgeX + badgeWidth - 6,
      badgeY + badgeHeight,
    );
    ctx.lineTo(badgeX + 6, badgeY + badgeHeight);
    ctx.quadraticCurveTo(
      badgeX,
      badgeY + badgeHeight,
      badgeX,
      badgeY + badgeHeight - 6,
    );
    ctx.lineTo(badgeX, badgeY + 6);
    ctx.quadraticCurveTo(badgeX, badgeY, badgeX + 6, badgeY);
    ctx.closePath();
    ctx.fill();

    // Badge text
    ctx.fillStyle = "#ffffff";
    ctx.fillText(confidenceText, badgeX + 8, badgeY + 16);

    // Draw separator line
    if (lines.length > 0) {
      ctx.strokeStyle = colors.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + cardPadding, cardY + headerHeight);
      ctx.lineTo(cardX + cardWidth - cardPadding, cardY + headerHeight);
      ctx.stroke();

      // Draw content lines
      ctx.font =
        "400 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = colors.text;

      lines.forEach((line, lineIndex) => {
        const lineY =
          cardY + headerHeight + cardPadding + lineIndex * lineHeight + 18;

        // Draw icon (emoji)
        ctx.font =
          "400 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
        ctx.fillText(line.icon, cardX + cardPadding, lineY);

        // Draw text
        ctx.font =
          "400 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
        ctx.fillStyle = colors.text;

        // Truncate text if too long
        let displayText = line.text;
        const maxWidth = maxLineWidth - 35;
        let textMetrics = ctx.measureText(displayText);

        if (textMetrics.width > maxWidth) {
          while (textMetrics.width > maxWidth && displayText.length > 0) {
            displayText = displayText.slice(0, -1);
            textMetrics = ctx.measureText(displayText + "...");
          }
          displayText += "...";
        }

        ctx.fillText(displayText, cardX + cardPadding + 28, lineY);
      });
    } else if (isRecognized) {
      // No additional info message for recognized people
      ctx.font =
        "italic 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = colors.textLight;
      ctx.fillText(
        "No additional info",
        cardX + cardPadding,
        cardY + headerHeight + 30,
      );
    }

    // Draw connection line from face to card (subtle)
    ctx.strokeStyle = colors.primary;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(bbox.x + bbox.width, bbox.y + bbox.height / 2);
    ctx.lineTo(cardX, cardY + headerHeight / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  });
}
