/**
 * Hook for managing unknown person notification queue
 * Shows notifications one at a time in order of detection count (highest first)
 */

import { useState, useEffect } from "react";
import { getPendingUnknowns, type PendingUnknown } from "~/lib/face-database";

export interface NotificationQueueItem {
  unknown: PendingUnknown;
}

/**
 * Manages the queue of unknown person notifications
 * @param refreshTrigger - Optional trigger to refresh the queue
 */
export function useNotificationQueue(refreshTrigger?: number) {
  const [queue, setQueue] = useState<NotificationQueueItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load pending unknowns from database
  const loadQueue = async () => {
    try {
      setIsLoading(true);
      const unknowns = await getPendingUnknowns();

      // Sort by detection count (highest first) and then by first seen
      const sorted = unknowns.sort((a, b) => {
        if (b.detectionCount !== a.detectionCount) {
          return b.detectionCount - a.detectionCount;
        }
        return a.firstSeen - b.firstSeen;
      });

      setQueue(sorted.map((unknown) => ({ unknown })));
    } catch (error) {
      console.error("[Notification Queue] Error loading queue:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Load queue on mount and when refreshTrigger changes
  useEffect(() => {
    void loadQueue();
  }, [refreshTrigger]);

  /**
   * Get the current notification to display (first in queue)
   */
  const getCurrentNotification = (): NotificationQueueItem | null => {
    return queue.length > 0 ? queue[0]! : null;
  };

  /**
   * Remove a notification from the queue
   */
  const removeFromQueue = (unknownId: string) => {
    setQueue((prev) => prev.filter((item) => item.unknown.id !== unknownId));
  };

  /**
   * Refresh the queue from database
   */
  const refresh = () => {
    void loadQueue();
  };

  /**
   * Dismiss a notification (remove from queue and UI)
   */
  const dismiss = (unknownId: string) => {
    removeFromQueue(unknownId);
  };

  /**
   * Clear the entire queue
   */
  const clearQueue = () => {
    setQueue([]);
  };

  return {
    queue,
    currentNotification: getCurrentNotification(),
    queueLength: queue.length,
    isLoading,
    removeFromQueue,
    refresh,
    dismiss,
    clearQueue,
  };
}
