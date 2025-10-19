import { z } from "zod";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "~/server/api/trpc";
import {
  getPersonNotesByUserId,
  getPersonNotesByTelegramId,
  updatePersonNoteContent,
  linkPersonNoteToFaceId,
  getPersonNoteByFaceId,
  getPersonNoteByName,
  createOrUpdatePersonNoteFromFace,
  appendToPersonNote,
} from "~/server/services/person-note-service";
import { getKnownPersonsForUser } from "~/server/services/message-context-service";
import { generateConversationAdvice, generateMeetingInsights } from "~/lib/gemini-advice";

export const personRouter = createTRPCRouter({
  /**
   * Get all person notes for the authenticated user
   */
  getPersonNotes: protectedProcedure.query(async ({ ctx }) => {
    return await getPersonNotesByUserId(ctx.userId);
  }),

  /**
   * Get known persons list for context (public for use in webhook)
   */
  getKnownPersons: publicProcedure
    .input(
      z.object({
        telegramId: z.bigint(),
      })
    )
    .query(async ({ input }) => {
      return await getKnownPersonsForUser(input.telegramId);
    }),

  /**
   * Update a person note manually
   */
  updatePersonNote: protectedProcedure
    .input(
      z.object({
        noteId: z.number(),
        content: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const success = await updatePersonNoteContent(input.noteId, input.content);

      if (!success) {
        throw new Error("Failed to update person note");
      }

      return { success: true };
    }),

  /**
   * Link a person note to a face database ID
   */
  linkToFace: protectedProcedure
    .input(
      z.object({
        noteId: z.number(),
        faceId: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const success = await linkPersonNoteToFaceId(input.noteId, input.faceId);

      if (!success) {
        throw new Error("Failed to link person note to face");
      }

      return { success: true };
    }),

  /**
   * Unlink a person note from a face database ID
   */
  unlinkFromFace: protectedProcedure
    .input(
      z.object({
        noteId: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      const success = await linkPersonNoteToFaceId(input.noteId, null);
      if (!success) {
        throw new Error("Failed to unlink person note from face");
      }
      return { success: true };
    }),

  /**
   * Get person notes by Telegram ID (for testing/debugging)
   */
  getPersonNotesByTelegram: publicProcedure
    .input(
      z.object({
        telegramId: z.bigint(),
      })
    )
    .query(async ({ input }) => {
      return await getPersonNotesByTelegramId(input.telegramId);
    }),

  /**
   * Get person note by face database ID
   */
  getPersonNoteByFaceId: protectedProcedure
    .input(
      z.object({
        faceId: z.string(),
      })
    )
    .query(async ({ ctx, input }) => {
      return await getPersonNoteByFaceId(input.faceId, ctx.userId);
    }),

  /**
   * Get person note by person name
   */
  getPersonNoteByName: protectedProcedure
    .input(
      z.object({
        personName: z.string(),
      })
    )
    .query(async ({ ctx, input }) => {
      return await getPersonNoteByName(input.personName, ctx.userId);
    }),

  /**
   * Sync face recognition with person notes
   * Creates or updates person note and links it to face ID
   */
  syncFaceWithNote: protectedProcedure
    .input(
      z.object({
        personName: z.string(),
        faceId: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const result = await createOrUpdatePersonNoteFromFace(
        input.personName,
        input.faceId,
        ctx.userId
      );

      if (!result) {
        throw new Error("Failed to sync face with person note");
      }

      return result;
    }),

  /**
   * Append meeting insights to person note
   */
  appendMeetingInsights: protectedProcedure
    .input(
      z.object({
        personName: z.string(),
        insights: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Get the person note first
      const personNote = await getPersonNoteByName(input.personName, ctx.userId);

      if (!personNote) {
        throw new Error("Person note not found");
      }

      const success = await appendToPersonNote(
        personNote.id,
        `Meeting insights: ${input.insights}`,
        personNote.content
      );

      if (!success) {
        throw new Error("Failed to append meeting insights");
      }

      return { success: true };
    }),

  /**
   * Get AI-generated conversation advice for a person
   */
  getConversationAdvice: protectedProcedure
    .input(
      z.object({
        personName: z.string(),
        meetingContext: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      // Get the person note
      const personNote = await getPersonNoteByName(input.personName, ctx.userId);

      const notes = personNote?.content || "";
      const advice = await generateConversationAdvice(
        input.personName,
        notes,
        input.meetingContext
      );

      return {
        ...advice,
        hasNotes: !!personNote && personNote.content.length > 0,
      };
    }),

  /**
   * Generate and append meeting insights to person note
   */
  generateAndAppendMeetingInsights: protectedProcedure
    .input(
      z.object({
        personName: z.string(),
        transcript: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Get the person note first
      const personNote = await getPersonNoteByName(input.personName, ctx.userId);

      if (!personNote) {
        throw new Error("Person note not found");
      }

      // Generate insights using Gemini
      const insights = await generateMeetingInsights(
        input.personName,
        input.transcript,
        personNote.content
      );

      // Append to person note
      const success = await appendToPersonNote(
        personNote.id,
        insights,
        personNote.content
      );

      if (!success) {
        throw new Error("Failed to append meeting insights");
      }

      return { success: true, insights };
    }),
});
