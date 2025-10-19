import { z } from "zod";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "~/server/api/trpc";
import {
  getPersonNotesByUserId,
  getPersonNotesByTelegramId,
  updatePersonNoteContent,
  linkPersonNoteToFaceId,
} from "~/server/services/person-note-service";
import { getKnownPersonsForUser } from "~/server/services/message-context-service";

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
});
