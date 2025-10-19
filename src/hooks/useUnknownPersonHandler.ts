import { useState, useCallback, type RefObject } from "react";
import { toast } from "sonner";
import { getDatabaseStats, removePendingUnknown, addOrUpdatePerson, addDismissedPerson } from "~/lib/face-database";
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
        
        console.log("[UnknownPersonHandler] Starting capture for:", name);

        // Convert the unknown person's descriptor to Float32Array for validation
        const targetDescriptor = new Float32Array(
          notification.unknown.faceDescriptor,
        );
        
        // IMMEDIATELY remove from pending unknowns and queue so they don't show up anymore
        await removePendingUnknown(unknownId);
        removeFromQueue(unknownId);
        
        // Refresh database stats
        const statsAfterRemoval = await getDatabaseStats();
        onStatsUpdate(statsAfterRemoval);
        onRefreshQueue();
        
        // Store the original photo first (count as 1/8)
        const originalDescriptor = targetDescriptor;
        const originalImage = notification.unknown.croppedImage;
        
        console.log("[UnknownPersonHandler] Stored original photo, saving to database...");
        setCaptureProgress({ current: 1, total: 8, status: "capturing" });
        
        // Save the first photo immediately to the database
        const initialSave = await addOrUpdatePerson(
          name,
          [originalDescriptor],
          [originalImage],
        );
        
        console.log(`[UnknownPersonHandler] Saved initial photo for ${name}`);
        
        // Update stats after saving first photo
        const statsAfterInitial = await getDatabaseStats();
        onStatsUpdate(statsAfterInitial);

        // Capture additional face samples (7 more to reach 8 total)
        // The targetDescriptor ensures we only capture the correct person
        const result = await capturePersonSamples(
          videoRef.current,
          name,
          {
            captureCount: 7, // Capture 7 more (we already have 1)
            intervalMs: 700,
            minConfidence: 0.65,
            minQualityScore: 60,
            enablePreprocessing: true,
            targetDescriptor: targetDescriptor,
            matchThreshold: 0.4,
            initialDescriptors: [originalDescriptor], // Include original photo
            initialImages: [originalImage],
          },
          (progress) => {
            console.log("[UnknownPersonHandler] Capture progress:", progress);
            // Add 1 to progress to account for original photo
            setCaptureProgress({
              current: progress.current + 1,
              total: 8,
              status: progress.status,
              message: progress.message,
            });
          },
        );

        if (result.success) {
          // Additional photos captured successfully
          // Note: result.capturedCount includes the original photo we already saved
          const totalPhotos = result.capturedCount;
          
          // Refresh database stats
          const stats = await getDatabaseStats();
          onStatsUpdate(stats);

          // Show success message with actual photo count
          toast.success(`${totalPhotos} ${totalPhotos === 1 ? 'photo' : 'photos'} of ${name} added to database!`, {
            description: totalPhotos < 8 
              ? `Captured ${totalPhotos} photos (target was 8)`
              : `Successfully captured all 8 photos`,
          });
        } else {
          // Even if additional capture failed, we still have the first photo saved
          toast.info(`1 photo of ${name} added to database`, {
            description: "Could not capture additional photos, but initial photo is saved",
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
        // Add to permanently dismissed list
        const descriptor = new Float32Array(notification.unknown.faceDescriptor);
        await addDismissedPerson(descriptor);
        
        // Remove from pending unknowns and queue
        await removePendingUnknown(unknownId);
        removeFromQueue(unknownId);

        // Refresh database stats
        const stats = await getDatabaseStats();
        onStatsUpdate(stats);

        // Refresh notification queue
        onRefreshQueue();

        toast.info("Unknown person permanently dismissed");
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
      clearQueue: () => void,
    ) => {
      try {
        if (allNotifications.length === 0) return;

        // Add all to permanently dismissed list and remove from pending unknowns
        for (const item of allNotifications) {
          const descriptor = new Float32Array(item.unknown.faceDescriptor);
          await addDismissedPerson(descriptor);
          await removePendingUnknown(item.unknown.id);
        }

        // Clear the entire queue at once
        clearQueue();

        // Refresh database stats
        const stats = await getDatabaseStats();
        onStatsUpdate(stats);

        // Refresh notification queue
        onRefreshQueue();

        toast.info(
          `Permanently dismissed ${allNotifications.length} unknown ${allNotifications.length === 1 ? "person" : "people"}`,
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
