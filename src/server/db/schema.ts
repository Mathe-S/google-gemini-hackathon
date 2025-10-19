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
    sessionId: d.varchar({ length: 256 }).notNull(), // Unique session identifier
    objectives: d.text(), // User's stated meeting objectives/goals
    reminders: d.jsonb(), // JSON array of topics to remember to discuss
    participants: d.jsonb(), // JSON array of expected participants with context
    additionalContext: d.text(), // Any other context the AI should know
    transcribedInput: d.text(), // Raw transcription of voice input
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [
    index("pre_meeting_brief_user_id_idx").on(t.userId),
    index("pre_meeting_brief_session_id_idx").on(t.sessionId),
    index("pre_meeting_brief_created_at_idx").on(t.createdAt),
  ],
);
