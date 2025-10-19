/**
 * Utility to merge local IndexedDB person data with remote server data
 * This allows us to show images from local storage while using server data
 */

import {
  getAllPeople as getLocalPeople,
  type Person as LocalPerson,
} from "./face-database";

// Server person type (from tRPC)
export interface ServerPerson {
  id: string;
  userId: string;
  name: string;
  faceDescriptors: unknown; // JSONB from database
  dateAdded: Date;
  lastSeen: Date | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  company: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date | null;
}

// Merged person type with both local and remote data
export interface MergedPerson extends ServerPerson {
  referenceImages?: string[]; // From local IndexedDB if available
  hasLocalData: boolean; // Flag to indicate if local data exists
}

/**
 * Merge local IndexedDB people with server people
 * Prioritizes server data but adds local images if available
 */
export async function mergeLocalAndServerPeople(
  serverPeople: ServerPerson[],
): Promise<MergedPerson[]> {
  try {
    // Get local people from IndexedDB
    const localPeople = await getLocalPeople();

    // Create a map of local people by name (case-insensitive)
    const localPeopleMap = new Map<string, LocalPerson>();
    for (const localPerson of localPeople) {
      const normalizedName = localPerson.name.toLowerCase().trim();
      localPeopleMap.set(normalizedName, localPerson);
    }

    // Merge server people with local data
    const merged: MergedPerson[] = serverPeople.map((serverPerson) => {
      const normalizedName = serverPerson.name.toLowerCase().trim();
      const localMatch = localPeopleMap.get(normalizedName);

      if (localMatch) {
        return {
          ...serverPerson,
          referenceImages: localMatch.referenceImages,
          hasLocalData: true,
        };
      }

      return {
        ...serverPerson,
        hasLocalData: false,
      };
    });

    console.log(
      `[PersonDataMerger] Merged ${serverPeople.length} server people with ${localPeople.length} local people`,
    );

    return merged;
  } catch (error) {
    console.error("[PersonDataMerger] Error merging data:", error);
    // If local data fails, just return server data without images
    return serverPeople.map((p) => ({ ...p, hasLocalData: false }));
  }
}

/**
 * Get only local people (useful for migration)
 */
export async function getLocalPeopleOnly(): Promise<LocalPerson[]> {
  try {
    return await getLocalPeople();
  } catch (error) {
    console.error("[PersonDataMerger] Error getting local people:", error);
    return [];
  }
}

/**
 * Check if local data exists
 */
export async function hasLocalData(): Promise<boolean> {
  try {
    const localPeople = await getLocalPeople();
    return localPeople.length > 0;
  } catch {
    return false;
  }
}
