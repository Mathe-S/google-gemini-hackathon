import { useState, useCallback, type RefObject } from "react";
import { toast } from "sonner";
import { getDatabaseStats, removePendingUnknown } from "~/lib/face-database";
import { capturePersonSamples, type CaptureProgress } from "~/lib/auto-capture";
import type { NotificationQueueItem } from "~/hooks/use-notification-queue";

interface UseUnknownPersonHandlerOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  onStatsUpdate: (stats: {
    peopleCount: number;
    pendingUnknownsCount: number;
  }) => void;
  onRefreshQueue: () => void;
  onStopDetection: () => void;
  onStartDetection: () => void;
}

export function useUnknownPersonHandler({
  videoRef,
  onStatsUpdate,
  onRefreshQueue,
  onStopDetection,
  onStartDetection,
}: UseUnknownPersonHandlerOptions) {
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureProgress, setCaptureProgress] =
    useState<CaptureProgress | null>(null);

  const handleSubmitName = useCallback(
    async (
      name: string,
      notification: NotificationQueueItem | null,
      removeFromQueue: (id: string) => void,
    ) => {
      if (!notification || !videoRef.current) return;

      const unknownId = notification.unknown.id;

      try {
        // Pause regular detection during capture
        onStopDetection();

        setIsCapturing(true);
        setCaptureProgress({ current: 0, total: 8, status: "capturing" });

        console.log("[UnknownPersonHandler] Starting capture for:", name);

        // Convert the unknown person's descriptor to Float32Array for validation
        const targetDescriptor = new Float32Array(
          notification.unknown.faceDescriptor,
        );

        // Capture multiple face samples with improved quality settings
        // The targetDescriptor ensures we only capture the correct person
        const result = await capturePersonSamples(
          videoRef.current,
          name,
          {
            captureCount: 8,
            intervalMs: 700,
            minConfidence: 0.65,
            minQualityScore: 60,
            enablePreprocessing: true,
            targetDescriptor: targetDescriptor,
            matchThreshold: 0.4,
          },
          (progress) => {
            console.log("[UnknownPersonHandler] Capture progress:", progress);
            setCaptureProgress(progress);
          },
        );

        if (result.success) {
          // Success! Remove from pending unknowns and queue
          await removePendingUnknown(unknownId);
          removeFromQueue(unknownId);

          // Refresh database stats
          const stats = await getDatabaseStats();
          onStatsUpdate(stats);

          // Refresh notification queue
          onRefreshQueue();

          // Show different messages for new vs updated people
          if (result.wasUpdated) {
            toast.success(`Updated ${name} with new face samples!`, {
              description: `Added ${result.capturedCount} more samples to improve recognition`,
            });
          } else {
            toast.success(`Added ${name} to recognized people!`, {
              description: `Captured ${result.capturedCount} face samples`,
            });
          }
        } else {
          toast.error("Failed to capture face samples", {
            description: result.error ?? "Please try again",
          });
        }
      } catch (error) {
        console.error("[UnknownPersonHandler] Error during capture:", error);
        toast.error("An error occurred during capture");
      } finally {
        setIsCapturing(false);
        setCaptureProgress(null);

        // Resume regular detection
        onStartDetection();
      }
    },
    [
      videoRef,
      onStatsUpdate,
      onRefreshQueue,
      onStopDetection,
      onStartDetection,
    ],
  );

  const handleDismissNotification = useCallback(
    async (
      notification: NotificationQueueItem | null,
      removeFromQueue: (id: string) => void,
    ) => {
      if (!notification) return;

      const unknownId = notification.unknown.id;

      try {
        // Remove from pending unknowns and queue
        await removePendingUnknown(unknownId);
        removeFromQueue(unknownId);

        // Refresh database stats
        const stats = await getDatabaseStats();
        onStatsUpdate(stats);

        // Refresh notification queue
        onRefreshQueue();

        toast.info("Unknown person dismissed");
      } catch (error) {
        console.error(
          "[UnknownPersonHandler] Error dismissing notification:",
          error,
        );
        toast.error("Failed to dismiss notification");
      }
    },
    [onStatsUpdate, onRefreshQueue],
  );

  const handleDismissAll = useCallback(
    async (
      allNotifications: NotificationQueueItem[],
      removeFromQueue: (id: string) => void,
    ) => {
      try {
        if (allNotifications.length === 0) return;

        // Remove all pending unknowns
        for (const item of allNotifications) {
          await removePendingUnknown(item.unknown.id);
          removeFromQueue(item.unknown.id);
        }

        // Refresh database stats
        const stats = await getDatabaseStats();
        onStatsUpdate(stats);

        // Refresh notification queue
        onRefreshQueue();

        toast.info(
          `Dismissed ${allNotifications.length} unknown ${allNotifications.length === 1 ? "person" : "people"}`,
        );
      } catch (error) {
        console.error(
          "[UnknownPersonHandler] Error dismissing all notifications:",
          error,
        );
        toast.error("Failed to dismiss all notifications");
      }
    },
    [onStatsUpdate, onRefreshQueue],
  );

  return {
    isCapturing,
    captureProgress,
    handleSubmitName,
    handleDismissNotification,
    handleDismissAll,
  };
}
