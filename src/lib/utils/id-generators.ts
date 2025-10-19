/**
 * ID Generation Utilities
 * Centralized functions for generating unique identifiers
 */

/**
 * Generate a unique message ID for deduplication
 * @param userId - User ID
 * @param text - Message text
 * @param timestamp - Optional timestamp (defaults to current time)
 * @returns Unique message ID
 */
export function generateMessageId(
  userId: string,
  text: string,
  timestamp?: number
): string {
  const ts = timestamp ?? Date.now();
  return `${userId}_${ts}_${text.substring(0, 20)}`;
}

/**
 * Generate a unique face ID
 * @param index - Optional index for multiple faces in same frame
 * @returns Unique face ID
 */
export function generateFaceId(index?: number): string {
  const timestamp = Date.now();
  return index !== undefined ? `face-${timestamp}-${index}` : `face-${timestamp}`;
}

/**
 * Generate a unique meeting ID
 * @returns Unique meeting ID
 */
export function generateMeetingId(): string {
  return `meeting-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Generate a unique action item ID
 * @returns Unique action item ID
 */
export function generateActionItemId(): string {
  return `action-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Generate a unique decision ID
 * @returns Unique decision ID
 */
export function generateDecisionId(): string {
  return `decision-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Generate a unique person ID
 * @returns Unique person ID
 */
export function generatePersonId(): string {
  return `person-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Generate a random alphanumeric string
 * @param length - Length of the string
 * @returns Random string
 */
export function generateRandomString(length: number): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}
