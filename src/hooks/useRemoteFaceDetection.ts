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

interface UseRemoteFaceDetectionOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  settings: RecognitionSettings;
  enabled: boolean;
  hasStream: boolean;
  onStatsUpdate?: (stats: {
    peopleCount: number;
    pendingUnknownsCount: number;
  }) => void;
  onUnknownDetected?: () => void; // Callback when new unknown is detected
}

export function useRemoteFaceDetection({
  videoRef,
  canvasRef,
  settings,
  enabled,
  hasStream,
  onStatsUpdate,
  onUnknownDetected,
}: UseRemoteFaceDetectionOptions) {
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
      if (hasUnknowns || Math.random() < 0.05) {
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
      console.error("[RemoteFaceDetection] Error during detection:", err);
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
    if (!enabled || !videoRef.current || !hasStream) {
      console.warn("[RemoteFaceDetection] Cannot start: disabled or not ready");
      return;
    }

    setIsDetecting(true);
    console.log("[RemoteFaceDetection] Starting detection");

    // Start with a staggered delay for performance
    setTimeout(() => {
      detectionIntervalRef.current = setInterval(() => {
        void detectAndRecognizeFaces();
      }, settings.detectionInterval * 1.5); // Slightly slower rate
    }, 500);
  }, [
    enabled,
    videoRef,
    hasStream,
    settings.detectionInterval,
    detectAndRecognizeFaces,
  ]);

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

  // Auto-manage detection based on enabled state and stream
  useEffect(() => {
    if (enabled && hasStream && !isDetecting) {
      // Wait for video to be ready
      setTimeout(() => {
        startDetection();
      }, 1000);
    } else if ((!enabled || !hasStream) && isDetecting) {
      stopDetection();
    }
  }, [enabled, hasStream, isDetecting, startDetection, stopDetection]);

  // Cleanup on unmount or stream change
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
