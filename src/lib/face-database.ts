/**
 * IndexedDB wrapper for storing face recognition data
 * Uses idb library for a cleaner API
 */

import { openDB, type IDBPDatabase } from "idb";

const DB_NAME = "FaceRecognitionDB";
const DB_VERSION = 3;

// Store names
const PEOPLE_STORE = "people";
const PENDING_UNKNOWNS_STORE = "pendingUnknowns";
const DISMISSED_PERSONS_STORE = "dismissedPersons";

/**
 * Metadata field types for dynamic person information
 */
export type MetadataFieldType = 'text' | 'multiline' | 'tags' | 'date';

export interface MetadataField {
  key: string;
  label: string;
  type: MetadataFieldType;
  value: string | string[];
  icon?: string; // Lucide icon name
}

/**
 * Person stored in the database
 */
export interface Person {
  id: string;
  name: string;
  faceDescriptors: number[][]; // Array of face embeddings (stored as arrays, not Float32Array)
  referenceImages: string[]; // Base64 encoded images
  dateAdded: number;
  lastSeen?: number;
  // Legacy fields (kept for backward compatibility)
  email?: string;
  phone?: string;
  role?: string;
  company?: string;
  notes?: string;
  // Dynamic metadata
  metadata?: MetadataField[];
}

/**
 * Unknown face detected multiple times
 */
export interface PendingUnknown {
  id: string;
  faceDescriptor: number[]; // Face embedding
  croppedImage: string; // Base64 encoded image
  detectionCount: number;
  firstSeen: number;
  lastSeen: number;
}

/**
 * Dismissed person - permanently ignored
 */
export interface DismissedPerson {
  faceDescriptor: number[]; // Face embedding
  dismissedAt: number;
  dismissedCount: number; // How many times this face was dismissed
}

let dbInstance: IDBPDatabase | null = null;

/**
 * Initialize the IndexedDB database
 * Creates object stores if they don't exist
 */
export async function initDatabase(): Promise<IDBPDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  try {
    dbInstance = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Create people store
        if (!db.objectStoreNames.contains(PEOPLE_STORE)) {
          const peopleStore = db.createObjectStore(PEOPLE_STORE, {
            keyPath: "id",
          });
          peopleStore.createIndex("name", "name", { unique: false });
          peopleStore.createIndex("dateAdded", "dateAdded", { unique: false });
          console.log("[Face DB] Created people store");
        }

        // Create pending unknowns store
        if (!db.objectStoreNames.contains(PENDING_UNKNOWNS_STORE)) {
          const unknownsStore = db.createObjectStore(PENDING_UNKNOWNS_STORE, {
            keyPath: "id",
          });
          unknownsStore.createIndex("detectionCount", "detectionCount", {
            unique: false,
          });
          unknownsStore.createIndex("firstSeen", "firstSeen", {
            unique: false,
          });
          console.log("[Face DB] Created pending unknowns store");
        }

        // Create dismissed persons store
        if (!db.objectStoreNames.contains(DISMISSED_PERSONS_STORE)) {
          const dismissedStore = db.createObjectStore(DISMISSED_PERSONS_STORE, {
            autoIncrement: true,
          });
          dismissedStore.createIndex("dismissedAt", "dismissedAt", {
            unique: false,
          });
          console.log("[Face DB] Created dismissed persons store");
        }
      },
    });

    console.log("[Face DB] Database initialized successfully");
    return dbInstance;
  } catch (error) {
    console.error("[Face DB] Error initializing database:", error);
    throw new Error("Failed to initialize face recognition database");
  }
}

/**
 * Find a person by name (case-insensitive)
 */
export async function findPersonByName(
  name: string,
): Promise<Person | undefined> {
  const db = await initDatabase();
  const people = (await db.getAll(PEOPLE_STORE)) as Person[];

  // Case-insensitive search
  const normalizedName = name.toLowerCase().trim();
  return people.find(
    (p: Person) => p.name.toLowerCase().trim() === normalizedName,
  );
}

/**
 * Add a new person to the database
 */
export async function addPerson(
  name: string,
  descriptors: Float32Array[],
  images: string[],
): Promise<Person> {
  const db = await initDatabase();

  const person: Person = {
    id: `person-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    name,
    faceDescriptors: descriptors.map((d) => Array.from(d)),
    referenceImages: images,
    dateAdded: Date.now(),
  };

  await db.add(PEOPLE_STORE, person);
  console.log(`[Face DB] Added person: ${name}`);

  return person;
}

/**
 * Add a new person or update an existing one with the same name
 * This prevents duplicate entries when naming unknown people
 */
export async function addOrUpdatePerson(
  name: string,
  descriptors: Float32Array[],
  images: string[],
): Promise<{ person: Person; isNew: boolean }> {
  const existingPerson = await findPersonByName(name);

  if (existingPerson) {
    // Person exists - merge the new descriptors and images
    console.log(
      `[Face DB] Person "${name}" already exists, merging ${descriptors.length} new descriptors`,
    );

    const mergedDescriptors = [
      ...existingPerson.faceDescriptors,
      ...descriptors.map((d) => Array.from(d)),
    ];

    const mergedImages = [...existingPerson.referenceImages, ...images];

    await updatePerson(existingPerson.id, {
      faceDescriptors: mergedDescriptors,
      referenceImages: mergedImages,
      lastSeen: Date.now(),
    });

    const updatedPerson = await getPerson(existingPerson.id);
    return {
      person: updatedPerson!,
      isNew: false,
    };
  } else {
    // Person doesn't exist - create new
    console.log(`[Face DB] Creating new person: ${name}`);
    const newPerson = await addPerson(name, descriptors, images);
    return {
      person: newPerson,
      isNew: true,
    };
  }
}

/**
 * Get all people from the database
 */
export async function getAllPeople(): Promise<Person[]> {
  const db = await initDatabase();
  const people = (await db.getAll(PEOPLE_STORE)) as Person[];
  return people;
}

/**
 * Get a person by ID
 */
export async function getPerson(id: string): Promise<Person | undefined> {
  const db = await initDatabase();
  return (await db.get(PEOPLE_STORE, id)) as Person | undefined;
}

/**
 * Update a person's information
 */
export async function updatePerson(
  id: string,
  updates: Partial<Omit<Person, "id">>,
): Promise<void> {
  const db = await initDatabase();
  const person = (await db.get(PEOPLE_STORE, id)) as Person | undefined;

  if (!person) {
    throw new Error(`Person with id ${id} not found`);
  }

  const updatedPerson: Person = { ...person, ...updates };
  await db.put(PEOPLE_STORE, updatedPerson);
  console.log(`[Face DB] Updated person: ${id}`);
}

/**
 * Delete a person from the database
 */
export async function deletePerson(id: string): Promise<void> {
  const db = await initDatabase();
  // eslint-disable-next-line drizzle/enforce-delete-with-where
  await db.delete(PEOPLE_STORE, id);
  console.log(`[Face DB] Deleted person: ${id}`);
}

/**
 * Add a pending unknown face
 */
export async function addPendingUnknown(
  descriptor: Float32Array,
  image: string,
): Promise<PendingUnknown> {
  const db = await initDatabase();

  const unknown: PendingUnknown = {
    id: `unknown-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    faceDescriptor: Array.from(descriptor),
    croppedImage: image,
    detectionCount: 1,
    firstSeen: Date.now(),
    lastSeen: Date.now(),
  };

  await db.add(PENDING_UNKNOWNS_STORE, unknown);
  console.log(`[Face DB] Added pending unknown`);

  return unknown;
}

/**
 * Get all pending unknowns
 */
export async function getPendingUnknowns(): Promise<PendingUnknown[]> {
  const db = await initDatabase();
  return (await db.getAll(PENDING_UNKNOWNS_STORE)) as PendingUnknown[];
}

/**
 * Update pending unknown detection count
 */
export async function updatePendingUnknownCount(id: string): Promise<void> {
  const db = await initDatabase();
  const unknown = (await db.get(PENDING_UNKNOWNS_STORE, id)) as
    | PendingUnknown
    | undefined;

  if (!unknown) {
    throw new Error(`Pending unknown with id ${id} not found`);
  }

  unknown.detectionCount += 1;
  unknown.lastSeen = Date.now();
  await db.put(PENDING_UNKNOWNS_STORE, unknown);
  console.log(`[Face DB] Updated pending unknown count: ${id}`);
}

/**
 * Remove a pending unknown
 */
export async function removePendingUnknown(id: string): Promise<void> {
  const db = await initDatabase();
  // eslint-disable-next-line drizzle/enforce-delete-with-where
  await db.delete(PENDING_UNKNOWNS_STORE, id);
  console.log(`[Face DB] Removed pending unknown: ${id}`);
}

/**
 * Find a similar pending unknown by comparing descriptors
 * Returns the ID if a match is found within threshold
 */
export async function findSimilarPendingUnknown(
  descriptor: Float32Array,
  threshold = 0.4,
): Promise<string | null> {
  const unknowns = await getPendingUnknowns();

  for (const unknown of unknowns) {
    const unknownDescriptor = new Float32Array(unknown.faceDescriptor);
    const distance = euclideanDistance(descriptor, unknownDescriptor);

    if (distance < threshold) {
      return unknown.id;
    }
  }

  return null;
}

/**
 * Clear all data from the database (for testing/reset)
 */
export async function clearAllData(): Promise<void> {
  const db = await initDatabase();
  await db.clear(PEOPLE_STORE);
  await db.clear(PENDING_UNKNOWNS_STORE);
  await db.clear(DISMISSED_PERSONS_STORE);
  console.log("[Face DB] Cleared all data");
}

/**
 * Get database statistics
 */
export async function getDatabaseStats(): Promise<{
  peopleCount: number;
  pendingUnknownsCount: number;
}> {
  const db = await initDatabase();
  const peopleCount = await db.count(PEOPLE_STORE);
  const pendingUnknownsCount = await db.count(PENDING_UNKNOWNS_STORE);

  return {
    peopleCount,
    pendingUnknownsCount,
  };
}

/**
 * Helper function to calculate Euclidean distance
 */
function euclideanDistance(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i]! - b[i]!;
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Convert Person to have Float32Array descriptors (for use with face detection)
 */
export function personToFloat32Arrays(person: Person): Person & {
  faceDescriptorsFloat32: Float32Array[];
} {
  return {
    ...person,
    faceDescriptorsFloat32: person.faceDescriptors.map(
      (d) => new Float32Array(d),
    ),
  };
}

/**
 * Convert PendingUnknown to have Float32Array descriptor
 */
export function unknownToFloat32Array(
  unknown: PendingUnknown,
): PendingUnknown & {
  faceDescriptorFloat32: Float32Array;
} {
  return {
    ...unknown,
    faceDescriptorFloat32: new Float32Array(unknown.faceDescriptor),
  };
}

/**
 * Add a dismissed person to permanent ignore list
 */
export async function addDismissedPerson(
  descriptor: Float32Array,
): Promise<void> {
  const db = await initDatabase();

  // Check if this face is already dismissed
  const existingDismissed = await findSimilarDismissedPerson(descriptor);
  
  if (existingDismissed !== null) {
    // Update the existing dismissed person's count
    const dismissed = (await db.get(DISMISSED_PERSONS_STORE, existingDismissed)) as DismissedPerson;
    dismissed.dismissedCount += 1;
    dismissed.dismissedAt = Date.now();
    await db.put(DISMISSED_PERSONS_STORE, dismissed, existingDismissed);
    console.log(`[Face DB] Updated dismissed person count`);
  } else {
    // Add new dismissed person
    const dismissed: DismissedPerson = {
      faceDescriptor: Array.from(descriptor),
      dismissedAt: Date.now(),
      dismissedCount: 1,
    };

    await db.add(DISMISSED_PERSONS_STORE, dismissed);
    console.log(`[Face DB] Added dismissed person`);
  }
}

/**
 * Get all dismissed persons
 */
export async function getDismissedPersons(): Promise<DismissedPerson[]> {
  const db = await initDatabase();
  return (await db.getAll(DISMISSED_PERSONS_STORE)) as DismissedPerson[];
}

/**
 * Check if a face descriptor matches a dismissed person
 * Returns the key if a match is found within threshold
 */
export async function findSimilarDismissedPerson(
  descriptor: Float32Array,
  threshold = 0.4,
): Promise<number | null> {
  const db = await initDatabase();
  const dismissed = await getDismissedPersons();

  for (let i = 0; i < dismissed.length; i++) {
    const dismissedDescriptor = new Float32Array(dismissed[i]!.faceDescriptor);
    const distance = euclideanDistance(descriptor, dismissedDescriptor);

    if (distance < threshold) {
      // Get the actual key from the database
      const keys = await db.getAllKeys(DISMISSED_PERSONS_STORE);
      return keys[i] as number;
    }
  }

  return null;
}

/**
 * Check if a face descriptor is in the dismissed list
 */
export async function isDismissedPerson(
  descriptor: Float32Array,
  threshold = 0.4,
): Promise<boolean> {
  const match = await findSimilarDismissedPerson(descriptor, threshold);
  return match !== null;
}

/**
 * Clear all dismissed persons (for testing/management)
 */
export async function clearDismissedPersons(): Promise<void> {
  const db = await initDatabase();
  await db.clear(DISMISSED_PERSONS_STORE);
  console.log("[Face DB] Cleared dismissed persons");
}
