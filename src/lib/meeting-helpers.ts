/**
 * Helper functions for meeting management
 */

import type { Participant } from "./action-item-extractor";
import type { DetectedPerson } from "~/components/camera/NewPeoplePanel";
import { generateMessageId as generateId } from "./utils/id-generators";

/**
 * Convert parsed brief participants to Participant format for action item extraction
 */
export function createMeetingParticipants(participantNames: string[]): Participant[] {
  return participantNames.map(name => ({
    name,
    aliases: [name.split(" ")[0] || name], // First name as alias
  }));
}

/**
 * Filter detected people for display (hide captured/processed)
 */
export function filterDetectedPeople(
  notificationQueue: Array<{ unknown: { id: string; firstSeen: number; croppedImage?: string; detectionCount?: number } }>,
  capturingPersonId: string | null,
  processedPeopleIds: Set<string>,
  captureProgress?: { current: number; total: number } | null
): DetectedPerson[] {
  return notificationQueue
    .filter(item => 
      item.unknown.id !== capturingPersonId && // Hide person being captured
      !processedPeopleIds.has(item.unknown.id) // Hide processed people
    )
    .map(item => ({
      id: item.unknown.id,
      timestamp: item.unknown.firstSeen,
      thumbnail: item.unknown.croppedImage,
      detectionCount: item.unknown.detectionCount,
      isCapturing: item.unknown.id === capturingPersonId,
      captureProgress: item.unknown.id === capturingPersonId && captureProgress
        ? { current: captureProgress.current, total: captureProgress.total }
        : undefined,
    }));
}

/**
 * Generate unique message ID for deduplication
 * @deprecated Use generateMessageId from ~/lib/utils/id-generators instead
 */
export function generateMessageId(userId: string, text: string, timestamp?: number): string {
  return generateId(userId, text, timestamp);
}
