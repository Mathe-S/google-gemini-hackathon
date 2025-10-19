/**
 * Settings management for face recognition system
 * Uses localStorage for persistence
 */

export interface RecognitionSettings {
  matchThreshold: number; // 0.3-0.8, lower = more lenient
  detectionInterval: number; // milliseconds between detection runs
  showOverlay: boolean; // show/hide face boxes and labels
  debugMode: boolean; // show additional debug info
}

const DEFAULT_SETTINGS: RecognitionSettings = {
  matchThreshold: 0.6,
  detectionInterval: 500,
  showOverlay: true,
  debugMode: false,
};

const SETTINGS_KEY = "face-recognition-settings";

/**
 * Load settings from localStorage
 */
export function loadSettings(): RecognitionSettings {
  if (typeof window === "undefined") {
    return DEFAULT_SETTINGS;
  }

  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (!stored) {
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(stored) as Partial<RecognitionSettings>;

    // Merge with defaults to handle missing keys
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch (error) {
    console.error("[Settings] Error loading settings:", error);
    return DEFAULT_SETTINGS;
  }
}

/**
 * Save settings to localStorage
 */
export function saveSettings(settings: RecognitionSettings): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    console.log("[Settings] Settings saved:", settings);
  } catch (error) {
    console.error("[Settings] Error saving settings:", error);
  }
}

/**
 * Reset settings to defaults
 */
export function resetSettings(): RecognitionSettings {
  if (typeof window !== "undefined") {
    localStorage.removeItem(SETTINGS_KEY);
  }
  return DEFAULT_SETTINGS;
}

/**
 * Get default settings
 */
export function getDefaultSettings(): RecognitionSettings {
  return { ...DEFAULT_SETTINGS };
}

/**
 * Validate settings values
 */
export function validateSettings(
  settings: Partial<RecognitionSettings>,
): RecognitionSettings {
  const validated: RecognitionSettings = {
    matchThreshold: DEFAULT_SETTINGS.matchThreshold,
    detectionInterval: DEFAULT_SETTINGS.detectionInterval,
    showOverlay: DEFAULT_SETTINGS.showOverlay,
    debugMode: DEFAULT_SETTINGS.debugMode,
  };

  // Validate match threshold (0.3-0.8)
  if (
    typeof settings.matchThreshold === "number" &&
    settings.matchThreshold >= 0.3 &&
    settings.matchThreshold <= 0.8
  ) {
    validated.matchThreshold = settings.matchThreshold;
  }

  // Validate detection interval (250, 500, 1000, 2000)
  if (
    typeof settings.detectionInterval === "number" &&
    [250, 500, 1000, 2000].includes(settings.detectionInterval)
  ) {
    validated.detectionInterval = settings.detectionInterval;
  }

  // Validate booleans
  if (typeof settings.showOverlay === "boolean") {
    validated.showOverlay = settings.showOverlay;
  }

  if (typeof settings.debugMode === "boolean") {
    validated.debugMode = settings.debugMode;
  }

  return validated;
}

/**
 * Format threshold for display
 */
export function formatThreshold(threshold: number): string {
  return threshold.toFixed(2);
}

/**
 * Get sensitivity description
 */
export function getSensitivityDescription(threshold: number): string {
  if (threshold <= 0.4) return "Very Lenient";
  if (threshold <= 0.5) return "Lenient";
  if (threshold <= 0.6) return "Balanced";
  if (threshold <= 0.7) return "Strict";
  return "Very Strict";
}

/**
 * Get interval description
 */
export function getIntervalDescription(interval: number): string {
  switch (interval) {
    case 250:
      return "Fastest (High CPU)";
    case 500:
      return "Fast (Recommended)";
    case 1000:
      return "Normal (Lower CPU)";
    case 2000:
      return "Slow (Lowest CPU)";
    default:
      return "Custom";
  }
}
