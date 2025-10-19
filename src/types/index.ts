/**
 * Centralized Type Definitions
 * Single source of truth for shared types across the application
 */

// ============================================================================
// Face Detection & Recognition Types
// ============================================================================

/**
 * Detected face with bounding box and descriptor
 */
export interface DetectedFace {
  id: string;
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  descriptor: Float32Array;
  confidence: number;
  landmarks?: any; // face-api.js FaceLandmarks68
}

/**
 * Person information for display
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
 * Face recognition statistics
 */
export interface FaceStats {
  totalFaces: number;
  knownFaces: number;
  unknownFaces: number;
}

/**
 * Database statistics
 */
export interface DatabaseStats {
  peopleCount: number;
  pendingUnknownsCount: number;
}

// ============================================================================
// Meeting Types
// ============================================================================

/**
 * Meeting participant
 */
export interface Participant {
  name: string;
  aliases?: string[];
}

/**
 * Parsed pre-meeting brief
 */
export interface ParsedBrief {
  objectives: string[];
  reminders: string[];
  participants: string[];
  context: string;
}

/**
 * Transcript message
 */
export interface TranscriptMessage {
  id: string;
  userId: string;
  text: string;
  timestamp: number;
  isLocal?: boolean;
}

/**
 * Action item from meeting
 */
export interface ActionItem {
  id: string;
  description: string;
  assignee: string | null;
  assigneeConfidence: "high" | "medium" | "low";
  deadline: Date | null;
  deadlineText: string | null;
  priority: "high" | "medium" | "low";
  context: string | null;
  sourceText: string | null;
}

/**
 * Decision made in meeting
 */
export interface Decision {
  id: string;
  description: string;
  participants: string[];
  context: string | null;
  sourceText: string | null;
}

/**
 * Next meeting information
 */
export interface NextMeeting {
  suggestedDate: Date | null;
  suggestedDateText: string | null;
  participants: string[];
  agenda: string[];
}

/**
 * Extraction result from AI analysis
 */
export interface ExtractionResult {
  actionItems: ActionItem[];
  decisions: Decision[];
  nextMeeting: NextMeeting | null;
  confidence: number;
}

// ============================================================================
// Agent Recommendation Types
// ============================================================================

/**
 * Recommended agent
 */
export interface Agent {
  id: string;
  name: string;
  description: string;
  category: string;
  relevanceScore: number;
  suggestedUse: string;
}

// ============================================================================
// Detected Person Types
// ============================================================================

/**
 * Detected unknown person
 */
export interface DetectedPerson {
  id: string;
  timestamp: number;
  thumbnail?: string;
  confidence?: number;
  detectionCount?: number;
  isCapturing?: boolean;
  captureProgress?: {
    current: number;
    total: number;
  };
}

// ============================================================================
// Settings Types
// ============================================================================

/**
 * Recognition settings
 */
export interface RecognitionSettings {
  detectionInterval: number;
  matchThreshold: number;
  showOverlay: boolean;
  minConfidence: number;
  maxFaces: number;
}

// ============================================================================
// Notification Queue Types
// ============================================================================

/**
 * Pending unknown person from database
 */
export interface PendingUnknown {
  id: string;
  firstSeen: number;
  lastSeen: number;
  detectionCount: number;
  croppedImage?: string;
  faceDescriptor: number[];
}

/**
 * Notification queue item
 */
export interface NotificationQueueItem {
  unknown: PendingUnknown;
}

// ============================================================================
// WebRTC / Peer Connection Types
// ============================================================================

/**
 * Peer connection state
 */
export type PeerConnectionState =
  | "new"
  | "connecting"
  | "connected"
  | "disconnected"
  | "failed"
  | "closed";

// ============================================================================
// Capture Progress Types
// ============================================================================

/**
 * Capture progress information
 */
export interface CaptureProgress {
  current: number;
  total: number;
}

// ============================================================================
// Pre-Meeting Brief Types
// ============================================================================

/**
 * Pre-meeting brief data from user input
 */
export interface PreMeetingBriefData {
  objectives: string;
  participants: string;
  reminders: string;
  context: string;
}
