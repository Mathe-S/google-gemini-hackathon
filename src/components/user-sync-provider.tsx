"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { api } from "~/trpc/react";

/**
 * UserSyncProvider - Automatically syncs the logged-in user to the database
 *
 * This component should be placed in the app layout to ensure users are
 * synced to the database when they first log in or access the app.
 *
 * It will:
 * - Check if a user is logged in via Clerk
 * - Automatically call the syncCurrentUser mutation to save/update user in DB
 * - Only runs once per session to avoid unnecessary API calls
 */
export function UserSyncProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const syncUser = api.user.syncCurrentUser.useMutation();
  const hasSynced = useRef(false);

  useEffect(() => {
    // Only sync if user is loaded, signed in, and we haven't synced yet
    if (
      isLoaded &&
      isSignedIn &&
      user &&
      !hasSynced.current &&
      !syncUser.isSuccess
    ) {
      hasSynced.current = true;
      syncUser.mutate();
    }
  }, [isLoaded, isSignedIn, user, syncUser]);

  return <>{children}</>;
}
