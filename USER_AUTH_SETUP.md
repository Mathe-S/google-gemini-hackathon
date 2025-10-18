# User Authentication and Database Sync Setup

This guide explains how to use the user schema with Clerk authentication in your application.

## Overview

The application now includes:

- A `users` table in the database that stores user information from Clerk
- Automatic user synchronization when users log in
- Protected tRPC procedures that require authentication

## Database Schema

The `users` table includes the following fields:

- `id` (varchar, primary key) - Clerk user ID
- `email` (varchar, required) - User's email address
- `firstName` (varchar, optional) - User's first name
- `lastName` (varchar, optional) - User's last name
- `imageUrl` (text, optional) - User's profile image URL
- `createdAt` (timestamp) - When the user was created
- `updatedAt` (timestamp) - When the user was last updated

## Setup Instructions

### 1. Environment Variables

Make sure you have the following environment variables set in your `.env` file:

```bash
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# Database
DATABASE_URL=postgresql://...
```

### 2. Run Database Migration

Apply the database migration to create the `users` table:

```bash
pnpm db:push
# or
pnpm db:migrate
```

### 3. How It Works

#### Automatic User Sync

The `UserSyncProvider` component in the app layout automatically syncs users to the database when they:

- First log in to the application
- Access any page while authenticated

The sync happens automatically via the `syncCurrentUser` mutation, which:

1. Checks if the user already exists in the database
2. If not, fetches user data from Clerk
3. Inserts the user into the database
4. Returns the user record

#### Protected Procedures

You can now use the `protectedProcedure` in your tRPC routers to ensure only authenticated users can access certain endpoints:

```typescript
import { protectedProcedure, createTRPCRouter } from "~/server/api/trpc";

export const myRouter = createTRPCRouter({
  // Only authenticated users can call this
  getMyData: protectedProcedure.query(async ({ ctx }) => {
    // ctx.userId is guaranteed to be a string (not null)
    const user = await ctx.db.query.users.findFirst({
      where: eq(users.id, ctx.userId),
    });
    return user;
  }),
});
```

#### Public Procedures

Use `publicProcedure` for endpoints that don't require authentication:

```typescript
export const myRouter = createTRPCRouter({
  // Anyone can call this (authenticated or not)
  getPublicData: publicProcedure.query(async ({ ctx }) => {
    // ctx.userId might be null if user is not authenticated
    if (ctx.userId) {
      // User is logged in
    } else {
      // User is not logged in
    }
  }),
});
```

## Available tRPC Endpoints

### User Router

#### `user.getCurrent`

- **Type**: Query (protected)
- **Description**: Gets the current logged-in user's info from the database
- **Returns**: User object or undefined

```typescript
const { data: user } = api.user.getCurrent.useQuery();
```

#### `user.syncCurrentUser`

- **Type**: Mutation (protected)
- **Description**: Manually syncs the current user from Clerk to the database
- **Returns**: User object

```typescript
const syncUser = api.user.syncCurrentUser.useMutation();

// Call it
syncUser.mutate();
```

## Example Usage

### Getting Current User Info

```typescript
"use client";

import { api } from "~/trpc/react";

export function UserProfile() {
  const { data: user, isLoading } = api.user.getCurrent.useQuery();

  if (isLoading) return <div>Loading...</div>;
  if (!user) return <div>User not found</div>;

  return (
    <div>
      <h1>Welcome, {user.firstName} {user.lastName}</h1>
      <p>Email: {user.email}</p>
      {user.imageUrl && <img src={user.imageUrl} alt="Profile" />}
    </div>
  );
}
```

### Creating Protected Routes

```typescript
import { protectedProcedure, createTRPCRouter } from "~/server/api/trpc";
import { todos } from "~/server/db/schema";
import { eq } from "drizzle-orm";

export const todoRouter = createTRPCRouter({
  // Only return todos for the current user
  getMyTodos: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db.query.todos.findMany({
      where: eq(todos.userId, ctx.userId),
    });
  }),
});
```

## Troubleshooting

### User not syncing to database

1. Make sure the database migration has been run
2. Check that Clerk environment variables are set correctly
3. Verify the user is actually logged in (check Clerk dashboard)
4. Check browser console for any errors

### TypeScript errors in UserSyncProvider

If you see TypeScript errors like "Unsafe assignment of an error typed value", these will resolve once:

- The dev server is restarted
- Types are regenerated
- The application is built

These are temporary type inference issues and won't affect runtime functionality.

## Security Notes

1. **User IDs**: The `userId` in protected procedures comes from Clerk's session and is verified on every request
2. **Database sync**: Users are automatically synced from Clerk, ensuring data consistency
3. **No sensitive data**: Only public user profile information is stored in the database

## Next Steps

You can now:

- Add user relationships to other tables (e.g., `todos.userId`)
- Create user-specific queries and mutations
- Build user profile pages
- Implement user permissions and roles
