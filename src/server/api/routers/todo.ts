import { z } from "zod";
import { eq, asc } from "drizzle-orm";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { todos } from "~/server/db/schema";

export const todoRouter = createTRPCRouter({
  // Get all todos
  getAll: publicProcedure.query(async ({ ctx }) => {
    const allTodos = await ctx.db.query.todos.findMany({
      orderBy: [asc(todos.order), asc(todos.createdAt)],
    });
    return allTodos;
  }),

  // Create a new todo
  create: publicProcedure
    .input(
      z.object({
        title: z.string().min(1),
        assignee: z.string().optional(),
        tags: z.array(z.string()).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Get the max order for new todos
      const maxOrderTodos = await ctx.db.query.todos.findMany({
        where: eq(todos.status, "todo"),
        orderBy: [asc(todos.order)],
      });

      const maxOrder =
        maxOrderTodos.length > 0
          ? Math.max(...maxOrderTodos.map((t) => t.order ?? 0))
          : 0;

      const [newTodo] = await ctx.db
        .insert(todos)
        .values({
          title: input.title,
          assignee: input.assignee,
          status: "todo",
          order: maxOrder + 1,
          tags: (input.tags ?? []).map((t) => t.trim()).filter((t) => t.length > 0),
        })
        .returning();

      return newTodo;
    }),

  // Update todo status and order
  updateStatus: publicProcedure
    .input(
      z.object({
        id: z.number(),
        status: z.enum(["todo", "inprogress", "done"]),
        order: z.number(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(todos)
        .set({
          status: input.status,
          order: input.order,
        })
        .where(eq(todos.id, input.id));
    }),

  // Update tags
  updateTags: publicProcedure
    .input(
      z.object({
        id: z.number(),
        tags: z.array(z.string()),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(todos)
        .set({ tags: input.tags.map((t) => t.trim()).filter((t) => t.length > 0) })
        .where(eq(todos.id, input.id));
    }),

  // Delete a todo
  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.delete(todos).where(eq(todos.id, input.id));
    }),
});
