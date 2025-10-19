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

export const people = createTable(
  "person",
  (d) => ({
    id: d.varchar({ length: 256 }).primaryKey(),
    userId: d.varchar({ length: 256 }).notNull(), // Owner of this person record (Clerk user ID)
    name: d.varchar({ length: 256 }).notNull(),
    faceDescriptors: d.jsonb().notNull(), // Array of face embeddings (number[][])
    dateAdded: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    lastSeen: d.timestamp({ withTimezone: true }),
    // Additional optional information
    email: d.varchar({ length: 256 }),
    phone: d.varchar({ length: 50 }),
    role: d.varchar({ length: 256 }),
    company: d.varchar({ length: 256 }),
    notes: d.text(),
    createdAt: d
      .timestamp({ withTimezone: true })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: d.timestamp({ withTimezone: true }).$onUpdate(() => new Date()),
  }),
  (t) => [
    index("person_user_id_idx").on(t.userId),
    index("person_name_idx").on(t.name),
    index("person_date_added_idx").on(t.dateAdded),
  ],
);
