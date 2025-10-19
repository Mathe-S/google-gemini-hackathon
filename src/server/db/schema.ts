// Example model schema from the Drizzle docs
// https://orm.drizzle.team/docs/sql-schema-declaration

import { sql } from "drizzle-orm";
import { index, pgTableCreator } from "drizzle-orm/pg-core";

/**
 * This is an example of how to use the multi-project schema feature of Drizzle ORM. Use the same
 * database instance for multiple projects.
 *
 * @see https://orm.drizzle.team/docs/goodies#multi-project-schema
 */
export const createTable = pgTableCreator(
  (name) => `google-gemini-hackathon-2_${name}`,
);

export const users = createTable(
  "user",
  (d) => ({
    id: d.varchar({ length: 256 }).primaryKey(), // Clerk user ID
    email: d.varchar({ length: 256 }).notNull(),
    firstName: d.varchar({ length: 256 }),
    lastName: d.varchar({ length: 256 }),
    imageUrl: d.text(),
    telegramId: d.bigint({ mode: "bigint" }).unique(),
    telegramConnectionToken: d.varchar({ length: 16 }).unique(),
    telegramConnectionTokenExpiry: d.timestamp({ withTimezone: true }),
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [
    index("email_idx").on(t.email),
    index("telegram_id_idx").on(t.telegramId),
    index("telegram_connection_token_idx").on(t.telegramConnectionToken),
  ],
);

export const posts = createTable(
  "post",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    name: d.varchar({ length: 256 }),
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [index("name_idx").on(t.name)],
);

export const todos = createTable(
  "todo",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    title: d.varchar({ length: 256 }).notNull(),
    status: d.varchar({ length: 50 }).notNull().default("todo"),
    assignee: d.varchar({ length: 256 }),
    order: d.integer().notNull().default(0),
    tags: d
      .text()
      .array()
      .default(sql`ARRAY[]::text[]`)
      .notNull(),
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [index("status_idx").on(t.status)],
);

export const notes = createTable(
  "note",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    userId: d.varchar({ length: 256 }), // Clerk user ID - nullable for Telegram-only users
    telegramId: d.bigint({ mode: "bigint" }), // Telegram user ID
    name: d.varchar({ length: 256 }).notNull(), // e.g., "18.md"
    path: d.varchar({ length: 512 }).notNull(), // e.g., "daily/2025/10/"
    content: d.text().notNull().default(""),
    noteType: d.varchar({ length: 50 }).notNull().default("daily"), // "daily", "photo", "audio", "file"
    storageUrl: d.text(), // Google Cloud Storage URL for media files
    metadata: d.jsonb(), // Additional Telegram message data
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [
    index("note_user_id_idx").on(t.userId),
    index("note_telegram_id_idx").on(t.telegramId),
    index("note_path_idx").on(t.path),
    index("note_type_idx").on(t.noteType),
  ],
);

export const meetingSummaries = createTable(
  "meeting_summary",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    meetingId: d.varchar({ length: 256 }).notNull(), // Unique meeting/call identifier
    userId: d.varchar({ length: 256 }), // Clerk user ID
    summaryText: d.text().notNull(),
    importantPeopleInfo: d.jsonb(), // JSON array of people mentioned and their context
    actionItems: d.jsonb(), // JSON array of action items extracted
    keyTopics: d.jsonb(), // JSON array of key discussion topics
    participants: d.jsonb(), // JSON array of participant IDs/names
    duration: d.integer(), // Meeting duration in seconds
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [
    index("meeting_summary_meeting_id_idx").on(t.meetingId),
    index("meeting_summary_user_id_idx").on(t.userId),
    index("meeting_summary_created_at_idx").on(t.createdAt),
  ],
);

export const preMeetingBriefs = createTable(
  "pre_meeting_brief",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    userId: d.varchar({ length: 256 }).notNull(), // Clerk user ID
    meetingId: d.varchar({ length: 256 }).notNull().unique(), // Unique meeting identifier
    objectives: d.text(), // User's stated meeting objectives/goals
    topics: d.jsonb(), // JSON array of topics to discuss
    reminders: d.jsonb(), // JSON array of topics to remember to discuss
    participants: d.jsonb(), // JSON array of expected participants with context
    meetingType: d.varchar({ length: 100 }), // Type of meeting (business, planning, etc)
    additionalContext: d.text(), // Any other context the AI should know
    transcribedInput: d.text(), // Raw transcription of voice input
    status: d.varchar({ length: 50 }).notNull().default("scheduled"), // scheduled, in_progress, completed
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [
    index("pre_meeting_brief_user_id_idx").on(t.userId),
    index("pre_meeting_brief_meeting_id_idx").on(t.meetingId),
    index("pre_meeting_brief_status_idx").on(t.status),
    index("pre_meeting_brief_created_at_idx").on(t.createdAt),
  ],
);

export const agentSuggestions = createTable(
  "agent_suggestion",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    meetingId: d.varchar({ length: 256 }).notNull(), // Links to preMeetingBriefs
    agentAddress: d.varchar({ length: 256 }).notNull(), // ASI agent address
    agentName: d.varchar({ length: 256 }).notNull(),
    capabilities: d.jsonb(), // JSON array of agent capabilities
    source: d.varchar({ length: 50 }).notNull(), // "pre-meeting" | "during-meeting"
    relevanceReason: d.text(), // Why this agent was suggested
    suggestedAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    activated: d.boolean().default(false),
    activatedAt: d.timestamp({ withTimezone: true }),
    dismissed: d.boolean().default(false),
    dismissedAt: d.timestamp({ withTimezone: true }),
    contextSnapshot: d.text(), // Conversation context when suggested
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  }),
  (t) => [
    index("agent_suggestion_meeting_id_idx").on(t.meetingId),
    index("agent_suggestion_source_idx").on(t.source),
    index("agent_suggestion_activated_idx").on(t.activated),
    index("agent_suggestion_suggested_at_idx").on(t.suggestedAt),
  ],
);

export const meetingContextTracking = createTable(
  "meeting_context_tracking",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    meetingId: d.varchar({ length: 256 }).notNull(),
    timestamp: d.timestamp({ withTimezone: true }).notNull(),
    currentTopic: d.varchar({ length: 256 }),
    topicsCovered: d.jsonb(), // JSON array of topics discussed
    topicsRemaining: d.jsonb(), // JSON array of topics not yet covered
    actionItems: d.jsonb(), // JSON array of action items identified
    remindersTriggered: d.jsonb(), // JSON array of reminders that were shown
    currentSpeaker: d.varchar({ length: 256 }),
    contextChange: d.boolean().default(false), // Did context shift?
    offTrack: d.boolean().default(false),
    transcriptSegment: d.text(), // Recent transcript that triggered this update
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  }),
  (t) => [
    index("meeting_context_meeting_id_idx").on(t.meetingId),
    index("meeting_context_timestamp_idx").on(t.timestamp),
    index("meeting_context_change_idx").on(t.contextChange),
  ],
);

export const meetingAttendance = createTable(
  "meeting_attendance",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    meetingId: d.varchar({ length: 256 }).notNull(),
    personName: d.varchar({ length: 256 }).notNull(),
    personFaceId: d.varchar({ length: 256 }), // Face database ID if known
    wasExpected: d.boolean().notNull().default(false), // Was this person in the pre-meeting brief?
    attended: d.boolean().notNull().default(false), // Was their face detected?
    firstDetectedAt: d.timestamp({ withTimezone: true }), // When first detected in meeting
    lastDetectedAt: d.timestamp({ withTimezone: true }), // When last detected
    detectionCount: d.integer().default(0), // How many times detected
    addedDuringMeeting: d.boolean().notNull().default(false), // Added after meeting started?
    addedBy: d.varchar({ length: 256 }), // User who added them (if manual)
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [
    index("meeting_attendance_meeting_id_idx").on(t.meetingId),
    index("meeting_attendance_person_name_idx").on(t.personName),
    index("meeting_attendance_attended_idx").on(t.attended),
    index("meeting_attendance_was_expected_idx").on(t.wasExpected),
  ],
);

export const personNotes = createTable(
  "person_note",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    personName: d.varchar({ length: 256 }).notNull(),
    personFaceId: d.varchar({ length: 256 }), // Links to face DB if person is known
    userId: d.varchar({ length: 256 }), // Clerk user ID - nullable for Telegram-only users
    telegramId: d.bigint({ mode: "bigint" }), // Telegram user ID
    content: d.text().notNull().default(""), // Markdown content
    noteType: d.varchar({ length: 50 }).notNull().default("telegram"), // "telegram", "manual", "meeting"
    metadata: d.jsonb(), // Additional context
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [
    index("person_note_person_name_idx").on(t.personName),
    index("person_note_telegram_id_idx").on(t.telegramId),
    index("person_note_user_id_idx").on(t.userId),
    index("person_note_created_at_idx").on(t.createdAt),
  ],
);

export const messageContext = createTable(
  "message_context",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    telegramId: d.bigint({ mode: "bigint" }).notNull(),
    messageText: d.text().notNull(),
    messageType: d.varchar({ length: 50 }).notNull(), // "text", "question", "note", "person_note"
    relatedPersonName: d.varchar({ length: 256 }), // Person name if person_note type
    timestamp: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  }),
  (t) => [
    index("message_context_telegram_id_idx").on(t.telegramId),
    index("message_context_timestamp_idx").on(t.timestamp),
  ],
);
