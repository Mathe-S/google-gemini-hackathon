import { z } from "zod";
import { eq } from "drizzle-orm";
import { clerkClient } from "@clerk/nextjs/server";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { users } from "~/server/db/schema";
import { generateConnectionCode } from "~/lib/connection-code-generator";

export const userRouter = createTRPCRouter({
  /**
   * Get the current logged-in user's info from the database
   */
  getCurrent: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.query.users.findFirst({
      where: eq(users.id, ctx.userId),
    });

    return user;
  }),

  /**
   * Sync the current user from Clerk to the database
   * This is called automatically when a user first accesses the app
   */
  syncCurrentUser: protectedProcedure.mutation(async ({ ctx }) => {
    try {
      console.log("[syncCurrentUser] Starting sync for user:", ctx.userId);
      
      // Check if user already exists in the database
      const existingUser = await ctx.db.query.users.findFirst({
        where: eq(users.id, ctx.userId),
      });

      if (existingUser) {
        console.log("[syncCurrentUser] User already exists in database");
        return existingUser;
      }

      console.log("[syncCurrentUser] User not found, fetching from Clerk...");
      
      // Fetch user data from Clerk
      const client = await clerkClient();
      const clerkUser = await client.users.getUser(ctx.userId);

      console.log("[syncCurrentUser] Clerk user data:", {
        id: clerkUser.id,
        emailCount: clerkUser.emailAddresses.length,
        hasFirstName: !!clerkUser.firstName,
        hasLastName: !!clerkUser.lastName,
      });

      // Get primary email address
      const primaryEmail = clerkUser.emailAddresses.find(
        (email) => email.id === clerkUser.primaryEmailAddressId
      );
      const emailAddress = primaryEmail?.emailAddress ?? 
                          clerkUser.emailAddresses[0]?.emailAddress ?? 
                          "";

      if (!emailAddress) {
        console.error("[syncCurrentUser] No email address found for user");
        throw new Error("User has no email address");
      }

      console.log("[syncCurrentUser] Inserting user into database...");

      // Insert the user into the database
      const [newUser] = await ctx.db
        .insert(users)
        .values({
          id: clerkUser.id,
          email: emailAddress,
          firstName: clerkUser.firstName ?? null,
          lastName: clerkUser.lastName ?? null,
          imageUrl: clerkUser.imageUrl ?? null,
        })
        .returning();

      console.log("[syncCurrentUser] User successfully synced:", newUser?.id);
      return newUser;
    } catch (error) {
      console.error("[syncCurrentUser] Error syncing user:", error);
      console.error("[syncCurrentUser] Error details:", {
        name: error instanceof Error ? error.name : "Unknown",
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }
  }),

  /**
   * Upsert (insert or update) a user from Clerk data
   * This is used by the webhook handler
   */
  upsert: publicProcedure
    .input(
      z.object({
        id: z.string(),
        email: z.string(),
        firstName: z.string().nullable(),
        lastName: z.string().nullable(),
        imageUrl: z.string().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Check if user exists
      const existingUser = await ctx.db.query.users.findFirst({
        where: eq(users.id, input.id),
      });

      if (existingUser) {
        // Update existing user
        const [updatedUser] = await ctx.db
          .update(users)
          .set({
            email: input.email,
            firstName: input.firstName,
            lastName: input.lastName,
            imageUrl: input.imageUrl,
          })
          .where(eq(users.id, input.id))
          .returning();

        return updatedUser;
      } else {
        // Insert new user
        const [newUser] = await ctx.db
          .insert(users)
          .values({
            id: input.id,
            email: input.email,
            firstName: input.firstName,
            lastName: input.lastName,
            imageUrl: input.imageUrl,
          })
          .returning();

        return newUser;
      }
    }),

  /**
   * Delete a user from the database
   * This is used by the webhook handler when a user is deleted in Clerk
   */
  delete: publicProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.delete(users).where(eq(users.id, input.id));
      return { success: true };
    }),

  /**
   * Generate a connection code for linking Telegram account
   * Returns a code that expires in 15 minutes
   */
  generateTelegramConnectionCode: protectedProcedure.mutation(
    async ({ ctx }) => {
      const code = generateConnectionCode();
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now

      // Update user with connection token and expiry
      await ctx.db
        .update(users)
        .set({
          telegramConnectionToken: code,
          telegramConnectionTokenExpiry: expiresAt,
        })
        .where(eq(users.id, ctx.userId));

      return {
        code,
        expiresAt,
      };
    },
  ),

  /**
   * Get the current user's Telegram connection status
   */
  getTelegramConnectionStatus: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.query.users.findFirst({
      where: eq(users.id, ctx.userId),
    });

    return {
      isConnected: !!user?.telegramId,
      telegramId: user?.telegramId ? String(user.telegramId) : null,
    };
  }),

  /**
   * Disconnect Telegram account from the user
   */
  disconnectTelegram: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db
      .update(users)
      .set({
        telegramId: null,
        telegramConnectionToken: null,
        telegramConnectionTokenExpiry: null,
      })
      .where(eq(users.id, ctx.userId));

    return { success: true };
  }),
});
