import { z } from "zod";
import { createTRPCRouter, publicProcedure, protectedProcedure } from "~/server/api/trpc";
import { meetingSummaries, preMeetingBriefs, agentSuggestions, meetingContextTracking } from "~/server/db/schema";
import { eq, desc, and } from "drizzle-orm";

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

  // Create pre-meeting brief
  createPreMeetingBrief: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
        objectives: z.string(),
        topics: z.array(z.string()),
        reminders: z.array(z.string()),
        participants: z.array(z.object({
          name: z.string(),
          userId: z.string().optional(),
          background: z.string().optional(),
          expertise: z.array(z.string()).optional(),
        })),
        meetingType: z.string().optional(),
        additionalContext: z.string().optional(),
        transcribedInput: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const brief = await ctx.db.insert(preMeetingBriefs).values({
        userId: ctx.userId,
        meetingId: input.meetingId,
        objectives: input.objectives,
        topics: input.topics,
        reminders: input.reminders,
        participants: input.participants,
        meetingType: input.meetingType,
        additionalContext: input.additionalContext,
        transcribedInput: input.transcribedInput,
        status: "scheduled",
      }).returning();

      return brief[0];
    }),

  // Get pre-meeting brief
  getPreMeetingBrief: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const brief = await ctx.db
        .select()
        .from(preMeetingBriefs)
        .where(
          and(
            eq(preMeetingBriefs.meetingId, input.meetingId),
            eq(preMeetingBriefs.userId, ctx.userId),
          ),
        )
        .limit(1);

      return brief[0] ?? null;
    }),

  // Update meeting status
  updateMeetingStatus: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
        status: z.enum(["scheduled", "in_progress", "completed"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.db
        .update(preMeetingBriefs)
        .set({ status: input.status })
        .where(
          and(
            eq(preMeetingBriefs.meetingId, input.meetingId),
            eq(preMeetingBriefs.userId, ctx.userId),
          ),
        )
        .returning();

      return updated[0];
    }),

  // Save agent suggestion
  saveAgentSuggestion: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
        agentAddress: z.string(),
        agentName: z.string(),
        capabilities: z.array(z.string()),
        source: z.enum(["pre-meeting", "during-meeting"]),
        relevanceReason: z.string(),
        contextSnapshot: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const suggestion = await ctx.db.insert(agentSuggestions).values({
        meetingId: input.meetingId,
        agentAddress: input.agentAddress,
        agentName: input.agentName,
        capabilities: input.capabilities,
        source: input.source,
        relevanceReason: input.relevanceReason,
        contextSnapshot: input.contextSnapshot,
      }).returning();

      return suggestion[0];
    }),

  // Get agent suggestions for meeting
  getAgentSuggestions: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
        source: z.enum(["pre-meeting", "during-meeting", "all"]).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const whereConditions = [eq(agentSuggestions.meetingId, input.meetingId)];
      
      if (input.source && input.source !== "all") {
        whereConditions.push(eq(agentSuggestions.source, input.source));
      }

      const suggestions = await ctx.db
        .select()
        .from(agentSuggestions)
        .where(and(...whereConditions))
        .orderBy(desc(agentSuggestions.suggestedAt));

      return suggestions;
    }),

  // Activate agent
  activateAgent: protectedProcedure
    .input(
      z.object({
        suggestionId: z.number(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.db
        .update(agentSuggestions)
        .set({
          activated: true,
          activatedAt: new Date(),
        })
        .where(eq(agentSuggestions.id, input.suggestionId))
        .returning();

      return updated[0];
    }),

  // Dismiss agent
  dismissAgent: protectedProcedure
    .input(
      z.object({
        suggestionId: z.number(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.db
        .update(agentSuggestions)
        .set({
          dismissed: true,
          dismissedAt: new Date(),
        })
        .where(eq(agentSuggestions.id, input.suggestionId))
        .returning();

      return updated[0];
    }),

  // Save meeting context tracking
  saveMeetingContext: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
        timestamp: z.date(),
        currentTopic: z.string().optional(),
        topicsCovered: z.array(z.string()),
        topicsRemaining: z.array(z.string()),
        actionItems: z.array(z.object({
          text: z.string(),
          assignee: z.string().optional(),
        })),
        remindersTriggered: z.array(z.string()),
        currentSpeaker: z.string().optional(),
        contextChange: z.boolean(),
        offTrack: z.boolean(),
        transcriptSegment: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const context = await ctx.db.insert(meetingContextTracking).values({
        meetingId: input.meetingId,
        timestamp: input.timestamp,
        currentTopic: input.currentTopic,
        topicsCovered: input.topicsCovered,
        topicsRemaining: input.topicsRemaining,
        actionItems: input.actionItems,
        remindersTriggered: input.remindersTriggered,
        currentSpeaker: input.currentSpeaker,
        contextChange: input.contextChange,
        offTrack: input.offTrack,
        transcriptSegment: input.transcriptSegment,
      }).returning();

      return context[0];
    }),

  // Get meeting context history
  getMeetingContextHistory: protectedProcedure
    .input(
      z.object({
        meetingId: z.string(),
        limit: z.number().min(1).max(100).default(50),
      }),
    )
    .query(async ({ ctx, input }) => {
      const history = await ctx.db
        .select()
        .from(meetingContextTracking)
        .where(eq(meetingContextTracking.meetingId, input.meetingId))
        .orderBy(desc(meetingContextTracking.timestamp))
        .limit(input.limit);

      return history;
    }),
});
