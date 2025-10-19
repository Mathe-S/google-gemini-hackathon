import { z } from "zod";
import { eq, and } from "drizzle-orm";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { people } from "~/server/db/schema";

export const personRouter = createTRPCRouter({
  /**
   * Get all people for the current user
   */
  getAll: protectedProcedure.query(async ({ ctx }) => {
    const allPeople = await ctx.db.query.people.findMany({
      where: eq(people.userId, ctx.userId),
      orderBy: (people, { desc }) => [desc(people.dateAdded)],
    });

    return allPeople;
  }),

  /**
   * Get a specific person by ID
   */
  getById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const person = await ctx.db.query.people.findFirst({
        where: and(eq(people.id, input.id), eq(people.userId, ctx.userId)),
      });

      return person;
    }),

  /**
   * Find a person by name (case-insensitive)
   */
  findByName: protectedProcedure
    .input(z.object({ name: z.string() }))
    .query(async ({ ctx, input }) => {
      const allPeople = await ctx.db.query.people.findMany({
        where: eq(people.userId, ctx.userId),
      });

      // Case-insensitive search
      const normalizedName = input.name.toLowerCase().trim();
      const person = allPeople.find(
        (p) => p.name.toLowerCase().trim() === normalizedName,
      );

      return person ?? null;
    }),

  /**
   * Create a new person
   */
  create: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string(),
        faceDescriptors: z.array(z.array(z.number())), // number[][]
        email: z.string().optional(),
        phone: z.string().optional(),
        role: z.string().optional(),
        company: z.string().optional(),
        notes: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [newPerson] = await ctx.db
        .insert(people)
        .values({
          id: input.id,
          userId: ctx.userId,
          name: input.name,
          faceDescriptors: input.faceDescriptors as unknown as Record<
            string,
            unknown
          >,
          dateAdded: new Date(),
          email: input.email ?? null,
          phone: input.phone ?? null,
          role: input.role ?? null,
          company: input.company ?? null,
          notes: input.notes ?? null,
        })
        .returning();

      return newPerson;
    }),

  /**
   * Update a person's information
   */
  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().optional(),
        faceDescriptors: z.array(z.array(z.number())).optional(),
        lastSeen: z.date().optional(),
        email: z.string().optional(),
        phone: z.string().optional(),
        role: z.string().optional(),
        company: z.string().optional(),
        notes: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...updateData } = input;

      // Verify ownership
      const existingPerson = await ctx.db.query.people.findFirst({
        where: and(eq(people.id, id), eq(people.userId, ctx.userId)),
      });

      if (!existingPerson) {
        throw new Error("Person not found or access denied");
      }

      const [updatedPerson] = await ctx.db
        .update(people)
        .set({
          ...(updateData.name && { name: updateData.name }),
          ...(updateData.faceDescriptors && {
            faceDescriptors: updateData.faceDescriptors as unknown as Record<
              string,
              unknown
            >,
          }),
          ...(updateData.lastSeen && { lastSeen: updateData.lastSeen }),
          ...(updateData.email !== undefined && { email: updateData.email }),
          ...(updateData.phone !== undefined && { phone: updateData.phone }),
          ...(updateData.role !== undefined && { role: updateData.role }),
          ...(updateData.company !== undefined && {
            company: updateData.company,
          }),
          ...(updateData.notes !== undefined && { notes: updateData.notes }),
        })
        .where(and(eq(people.id, id), eq(people.userId, ctx.userId)))
        .returning();

      return updatedPerson;
    }),

  /**
   * Add or update a person (merge descriptors if exists)
   */
  addOrUpdate: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        faceDescriptors: z.array(z.array(z.number())),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Check if person exists
      const allPeople = await ctx.db.query.people.findMany({
        where: eq(people.userId, ctx.userId),
      });

      const normalizedName = input.name.toLowerCase().trim();
      const existingPerson = allPeople.find(
        (p) => p.name.toLowerCase().trim() === normalizedName,
      );

      if (existingPerson) {
        // Merge descriptors
        const existingDescriptors =
          existingPerson.faceDescriptors as number[][];
        const mergedDescriptors = [
          ...existingDescriptors,
          ...input.faceDescriptors,
        ];

        const [updatedPerson] = await ctx.db
          .update(people)
          .set({
            faceDescriptors: mergedDescriptors as unknown as Record<
              string,
              unknown
            >,
            lastSeen: new Date(),
          })
          .where(
            and(
              eq(people.id, existingPerson.id),
              eq(people.userId, ctx.userId),
            ),
          )
          .returning();

        return { person: updatedPerson, isNew: false };
      } else {
        // Create new person
        const newId = `person-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const [newPerson] = await ctx.db
          .insert(people)
          .values({
            id: newId,
            userId: ctx.userId,
            name: input.name,
            faceDescriptors: input.faceDescriptors as unknown as Record<
              string,
              unknown
            >,
            dateAdded: new Date(),
          })
          .returning();

        return { person: newPerson, isNew: true };
      }
    }),

  /**
   * Delete a person
   */
  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // Verify ownership before deleting
      const existingPerson = await ctx.db.query.people.findFirst({
        where: and(eq(people.id, input.id), eq(people.userId, ctx.userId)),
      });

      if (!existingPerson) {
        throw new Error("Person not found or access denied");
      }

      await ctx.db
        .delete(people)
        .where(and(eq(people.id, input.id), eq(people.userId, ctx.userId)));

      return { success: true };
    }),

  /**
   * Clear all people for the current user
   */
  clearAll: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.delete(people).where(eq(people.userId, ctx.userId));
    return { success: true };
  }),

  /**
   * Get statistics about people
   */
  getStats: protectedProcedure.query(async ({ ctx }) => {
    const allPeople = await ctx.db.query.people.findMany({
      where: eq(people.userId, ctx.userId),
    });

    return {
      peopleCount: allPeople.length,
      totalDescriptors: allPeople.reduce(
        (sum, person) => sum + (person.faceDescriptors as number[][]).length,
        0,
      ),
    };
  }),
});
