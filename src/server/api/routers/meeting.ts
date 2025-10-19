import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { meetingSummaries } from "~/server/db/schema";
import { eq, desc } from "drizzle-orm";

export const meetingRouter = createTRPCRouter({
  // Save meeting summary
  saveSummary: publicProcedure
    .input(
      z.object({
        meetingId: z.string(),
        userId: z.string().optional(),
        summaryText: z.string(),
        importantPeopleInfo: z.array(z.any()).optional(),
        actionItems: z.array(z.string()).optional(),
        keyTopics: z.array(z.string()).optional(),
        participants: z.array(z.string()).optional(),
        duration: z.number().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const summary = await ctx.db.insert(meetingSummaries).values({
        meetingId: input.meetingId,
        userId: input.userId,
        summaryText: input.summaryText,
        importantPeopleInfo: input.importantPeopleInfo,
        actionItems: input.actionItems,
        keyTopics: input.keyTopics,
        participants: input.participants,
        duration: input.duration,
      }).returning();

      return summary[0];
    }),

  // Get summaries for a user
  getSummaries: publicProcedure
    .input(
      z.object({
        userId: z.string().optional(),
        limit: z.number().min(1).max(100).default(10),
      }),
    )
    .query(async ({ ctx, input }) => {
      if (!input.userId) {
        return [];
      }

      const summaries = await ctx.db
        .select()
        .from(meetingSummaries)
        .where(eq(meetingSummaries.userId, input.userId))
        .orderBy(desc(meetingSummaries.createdAt))
        .limit(input.limit);

      return summaries;
    }),

  // Get a specific meeting summary
  getSummary: publicProcedure
    .input(
      z.object({
        meetingId: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const summary = await ctx.db
        .select()
        .from(meetingSummaries)
        .where(eq(meetingSummaries.meetingId, input.meetingId))
        .limit(1);

      return summary[0] ?? null;
    }),
});
