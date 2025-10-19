/**
 * Image Preprocessing for Face Detection
 * Enhances video frames for better face detection and recognition
 */

export interface PreprocessingConfig {
  enableContrast: boolean;
  contrastFactor: number;
  enableBrightness: boolean;
  brightnessFactor: number;
  enableSharpening: boolean;
  enableNoiseReduction: boolean;
}

const DEFAULT_CONFIG: PreprocessingConfig = {
  enableContrast: true,
  contrastFactor: 1.2,
  enableBrightness: true,
  brightnessFactor: 10,
  enableSharpening: false, // Can be expensive
  enableNoiseReduction: false, // Can be expensive
};

/**
 * Preprocess video frame for better face detection
 * Returns a canvas with enhanced image
 */
export function preprocessVideoFrame(
  videoElement: HTMLVideoElement,
  config: Partial<PreprocessingConfig> = {},
): HTMLCanvasElement {
  const fullConfig = { ...DEFAULT_CONFIG, ...config };

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not get canvas context");
  }

  canvas.width = videoElement.videoWidth;
  canvas.height = videoElement.videoHeight;

  // Draw video frame
  ctx.drawImage(videoElement, 0, 0);

  // Get image data
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // Apply enhancements
  if (fullConfig.enableContrast || fullConfig.enableBrightness) {
    enhanceContrastAndBrightness(
      data,
      fullConfig.enableContrast ? fullConfig.contrastFactor : 1.0,
      fullConfig.enableBrightness ? fullConfig.brightnessFactor : 0,
    );
  }

  if (fullConfig.enableSharpening) {
    sharpenImage(imageData, canvas.width, canvas.height);
  }

  if (fullConfig.enableNoiseReduction) {
    reduceNoise(imageData, canvas.width, canvas.height);
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Enhance contrast and brightness
 */
function enhanceContrastAndBrightness(
  data: Uint8ClampedArray,
  contrast: number,
  brightness: number,
): void {
  // Contrast formula: factor * (value - 128) + 128
  const factor =
    (259 * (contrast * 255 + 255)) / (255 * (259 - contrast * 255));

  for (let i = 0; i < data.length; i += 4) {
    // Apply contrast
    let r = data[i]!;
    let g = data[i + 1]!;
    let b = data[i + 2]!;

    // Apply contrast
    r = factor * (r - 128) + 128;
    g = factor * (g - 128) + 128;
    b = factor * (b - 128) + 128;

    // Apply brightness
    r += brightness;
    g += brightness;
    b += brightness;

    // Clamp values
    data[i] = Math.min(255, Math.max(0, r));
    data[i + 1] = Math.min(255, Math.max(0, g));
    data[i + 2] = Math.min(255, Math.max(0, b));
  }
}

/**
 * Sharpen image using convolution
 */
function sharpenImage(
  imageData: ImageData,
  width: number,
  height: number,
): void {
  // Sharpening kernel
  const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];

  applyConvolution(imageData, width, height, kernel, 1);
}

/**
 * Reduce noise using simple blur
 */
function reduceNoise(
  imageData: ImageData,
  width: number,
  height: number,
): void {
  // Gaussian blur kernel (3x3)
  const kernel = [1, 2, 1, 2, 4, 2, 1, 2, 1];

  applyConvolution(imageData, width, height, kernel, 16);
}

/**
 * Apply convolution filter
 */
function applyConvolution(
  imageData: ImageData,
  width: number,
  height: number,
  kernel: number[],
  divisor: number,
): void {
  const data = imageData.data;
  const output = new Uint8ClampedArray(data);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let r = 0,
        g = 0,
        b = 0;

      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const idx = ((y + ky) * width + (x + kx)) * 4;
          const kernelIdx = (ky + 1) * 3 + (kx + 1);
          const weight = kernel[kernelIdx]!;

          r += data[idx]! * weight;
          g += data[idx + 1]! * weight;
          b += data[idx + 2]! * weight;
        }
      }

      const idx = (y * width + x) * 4;
      output[idx] = Math.min(255, Math.max(0, r / divisor));
      output[idx + 1] = Math.min(255, Math.max(0, g / divisor));
      output[idx + 2] = Math.min(255, Math.max(0, b / divisor));
    }
  }

  // Copy output back to imageData
  data.set(output);
}

/**
 * Auto-adjust brightness based on average luminance
 */
export function autoAdjustBrightness(
  videoElement: HTMLVideoElement,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not get canvas context");
  }

  canvas.width = videoElement.videoWidth;
  canvas.height = videoElement.videoHeight;

  ctx.drawImage(videoElement, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // Calculate average brightness
  let totalBrightness = 0;
  for (let i = 0; i < data.length; i += 4) {
    totalBrightness +=
      0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
  }
  const avgBrightness = totalBrightness / (data.length / 4);

  // Target brightness: 128 (middle gray)
  const targetBrightness = 128;
  const adjustment = targetBrightness - avgBrightness;

  // Apply adjustment (limited to ±50)
  const clampedAdjustment = Math.min(50, Math.max(-50, adjustment));

  if (Math.abs(clampedAdjustment) > 5) {
    enhanceContrastAndBrightness(data, 1.0, clampedAdjustment);
    ctx.putImageData(imageData, 0, 0);
  }

  return canvas;
}

/**
 * Check if preprocessing would be beneficial
 */
export function shouldPreprocess(videoElement: HTMLVideoElement): {
  recommend: boolean;
  reason?: string;
} {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return { recommend: false };
  }

  // Sample center region
  const sampleSize = Math.min(200, videoElement.videoWidth / 2);
  const x = (videoElement.videoWidth - sampleSize) / 2;
  const y = (videoElement.videoHeight - sampleSize) / 2;

  canvas.width = sampleSize;
  canvas.height = sampleSize;

  ctx.drawImage(
    videoElement,
    x,
    y,
    sampleSize,
    sampleSize,
    0,
    0,
    sampleSize,
    sampleSize,
  );

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // Calculate average brightness
  let totalBrightness = 0;
  for (let i = 0; i < data.length; i += 4) {
    totalBrightness +=
      0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
  }
  const avgBrightness = totalBrightness / (data.length / 4);

  // Recommend preprocessing if too dark or too bright
  if (avgBrightness < 80) {
    return { recommend: true, reason: "Image too dark" };
  } else if (avgBrightness > 180) {
    return { recommend: true, reason: "Image too bright" };
  }

  return { recommend: false };
}

/**
 * Preprocess with automatic adjustments
 */
export function preprocessAuto(
  videoElement: HTMLVideoElement,
): HTMLCanvasElement {
  const check = shouldPreprocess(videoElement);

  if (!check.recommend) {
    // No preprocessing needed, return original
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get canvas context");

    canvas.width = videoElement.videoWidth;
    canvas.height = videoElement.videoHeight;
    ctx.drawImage(videoElement, 0, 0);
    return canvas;
  }

  // Apply auto-brightness adjustment
  return autoAdjustBrightness(videoElement);
}
