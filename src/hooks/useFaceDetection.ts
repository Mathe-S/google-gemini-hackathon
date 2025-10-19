import {
  useRef,
  useState,
  useCallback,
  useEffect,
  type RefObject,
} from "react";
import {
  recognizeAndProcessFaces,
  type RecognitionResult,
} from "~/lib/face-recognition-manager";
import { getDatabaseStats } from "~/lib/face-database";
import { drawPersonInfoCards, type PersonInfo } from "~/lib/face-detection";
import type { RecognitionSettings } from "~/lib/settings";

interface UseFaceDetectionOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  settings: RecognitionSettings;
  enabled: boolean;
  isActive: boolean;
  onStatsUpdate?: (stats: {
    peopleCount: number;
    pendingUnknownsCount: number;
  }) => void;
  onUnknownDetected?: () => void; // Callback when new unknown is detected
}

export function useFaceDetection({
  videoRef,
  canvasRef,
  settings,
  enabled,
  isActive,
  onStatsUpdate,
  onUnknownDetected,
}: UseFaceDetectionOptions) {
  const [isDetecting, setIsDetecting] = useState(false);
  const [recognitionResults, setRecognitionResults] = useState<
    RecognitionResult[]
  >([]);
  const detectionIntervalRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const detectAndRecognizeFaces = useCallback(async () => {
    if (!enabled) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || video.readyState !== 4) {
      return;
    }

    try {
      // Recognize faces in the video frame with improved settings
      const results = await recognizeAndProcessFaces(video, {
        detectionMinConfidence: 0.65,
        matchThreshold: settings.matchThreshold,
        maxFaces: 10,
        enablePreprocessing: true,
      });

      // Check if there are unknown faces
      const hasUnknowns = results.some((r) => r.isUnknown);
      const prevUnknownCount = recognitionResults.filter(
        (r) => r.isUnknown,
      ).length;
      const newUnknownCount = results.filter((r) => r.isUnknown).length;

      setRecognitionResults(results);

      // Update database stats and notify if unknowns detected
      if (hasUnknowns || Math.random() < 0.1) {
        const stats = await getDatabaseStats();
        onStatsUpdate?.(stats);

        // If unknown count increased, notify to refresh queue
        if (hasUnknowns && newUnknownCount > prevUnknownCount) {
          onUnknownDetected?.();
        }
      }

      // Draw overlay on canvas
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (settings.showOverlay) {
          // Convert results to PersonInfo format
          const personsInfo: PersonInfo[] = results.map((r) => ({
            name: r.isUnknown ? "Unknown" : (r.person?.name ?? "Unknown"),
            role: r.person?.role,
            company: r.person?.company,
            email: r.person?.email,
            phone: r.person?.phone,
            notes: r.person?.notes,
            confidence: r.confidence,
            isUnknown: r.isUnknown,
          }));

          drawPersonInfoCards(
            canvas,
            results.map((r) => r.face),
            personsInfo,
          );
        }
      }
    } catch (err) {
      console.error("[FaceDetection] Error during detection:", err);
    }
  }, [
    enabled,
    videoRef,
    canvasRef,
    settings,
    onStatsUpdate,
    onUnknownDetected,
    recognitionResults,
  ]);

  const startDetection = useCallback(() => {
    if (!enabled || !videoRef.current) {
      console.warn("[FaceDetection] Cannot start: disabled or video not ready");
      return;
    }

    setIsDetecting(true);
    console.log("[FaceDetection] Starting detection");

    detectionIntervalRef.current = setInterval(() => {
      void detectAndRecognizeFaces();
    }, settings.detectionInterval);
  }, [enabled, videoRef, settings.detectionInterval, detectAndRecognizeFaces]);

  const stopDetection = useCallback(() => {
    setIsDetecting(false);
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
    }
    setRecognitionResults([]);

    // Clear canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    }
  }, [canvasRef]);

  // Auto-manage detection based on enabled state
  useEffect(() => {
    if (enabled && isActive && !isDetecting) {
      startDetection();
    } else if ((!enabled || !isActive) && isDetecting) {
      stopDetection();
    }
  }, [enabled, isActive, isDetecting, startDetection, stopDetection]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
    };
  }, []);

  return {
    isDetecting,
    recognitionResults,
    startDetection,
    stopDetection,
  };
}
