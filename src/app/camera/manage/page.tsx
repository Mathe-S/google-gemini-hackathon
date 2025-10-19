"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { toast } from "sonner";
import { PersonCard } from "~/components/person-card";
import { AlertCircle, ArrowLeft, Users, Trash2, Database } from "lucide-react";
import { api } from "~/trpc/react";
import {
  mergeLocalAndServerPeople,
  hasLocalData,
  getLocalPeopleOnly,
  type MergedPerson,
} from "~/lib/person-data-merger";

export default function ManagePage() {
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [mergedPeople, setMergedPeople] = useState<MergedPerson[]>([]);
  const [hasLocal, setHasLocal] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const [localOnlyCount, setLocalOnlyCount] = useState(0);
  const [isMigrating, setIsMigrating] = useState(false);

  // tRPC queries and mutations
  const {
    data: serverPeople = [],
    isLoading: isLoadingServer,
    refetch,
  } = api.person.getAll.useQuery();

  const clearAllMutation = api.person.clearAll.useMutation({
    onSuccess: () => {
      toast.success("All data cleared successfully");
      setShowClearConfirm(false);
      void refetch();
    },
    onError: (error) => {
      console.error("[Manage] Error clearing data:", error);
      toast.error("Failed to clear data");
    },
  });

  const createPersonMutation = api.person.create.useMutation({
    onSuccess: () => {
      void refetch();
    },
  });

  // Merge local and server data whenever server data changes
  // Use JSON.stringify to detect actual data changes, not reference changes
  const serverPeopleJson = JSON.stringify(serverPeople);

  useEffect(() => {
    const mergePeople = async () => {
      setIsMerging(true);
      try {
        const parsed = JSON.parse(serverPeopleJson) as typeof serverPeople;
        const merged = await mergeLocalAndServerPeople(parsed);
        setMergedPeople(merged);

        // Check if local data exists
        const hasLocalCheck = await hasLocalData();
        setHasLocal(hasLocalCheck);

        // Check for people that only exist locally
        const localPeople = await getLocalPeopleOnly();
        const serverNames = new Set(
          parsed.map((p) => p.name.toLowerCase().trim()),
        );
        const localOnly = localPeople.filter(
          (p) => !serverNames.has(p.name.toLowerCase().trim()),
        );
        setLocalOnlyCount(localOnly.length);
      } catch (error) {
        console.error("[Manage] Error merging data:", error);
        setMergedPeople(
          serverPeople.map((p) => ({ ...p, hasLocalData: false })),
        );
      } finally {
        setIsMerging(false);
      }
    };

    void mergePeople();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverPeopleJson]); // Only re-run when actual data changes

  const isLoading = isLoadingServer || isMerging;

  // Handle clearing all data
  const handleClearAll = () => {
    clearAllMutation.mutate();
  };

  // Handle person deleted
  const handlePersonDeleted = () => {
    void refetch();
  };

  // Handle person updated
  const handlePersonUpdated = () => {
    void refetch();
  };

  // Handle migration of local data to server
  const handleMigrateLocal = async () => {
    setIsMigrating(true);
    try {
      const localPeople = await getLocalPeopleOnly();
      const serverNames = new Set(
        serverPeople.map((p) => p.name.toLowerCase().trim()),
      );

      // Filter to only people that don't exist on server
      const peopleToMigrate = localPeople.filter(
        (p) => !serverNames.has(p.name.toLowerCase().trim()),
      );

      if (peopleToMigrate.length === 0) {
        toast.info("All local people already exist on server");
        setIsMigrating(false);
        return;
      }

      // Migrate each person
      let migratedCount = 0;
      for (const person of peopleToMigrate) {
        try {
          await createPersonMutation.mutateAsync({
            id: person.id,
            name: person.name,
            faceDescriptors: person.faceDescriptors,
            email: person.email,
            phone: person.phone,
            role: person.role,
            company: person.company,
            notes: person.notes,
          });
          migratedCount++;
        } catch (error) {
          console.error(`Failed to migrate ${person.name}:`, error);
        }
      }

      toast.success(
        `Successfully migrated ${migratedCount} ${migratedCount === 1 ? "person" : "people"} to server`,
      );
      void refetch();
    } catch (error) {
      console.error("[Manage] Error migrating data:", error);
      toast.error("Failed to migrate local data");
    } finally {
      setIsMigrating(false);
    }
  };

  return (
    <div className="container mx-auto p-8">
      <div className="mb-8 flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/camera">
              <Button variant="outline" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Camera
              </Button>
            </Link>
            <div>
              <h1 className="text-4xl font-bold">People Management</h1>
              <p className="text-gray-600 dark:text-gray-400">
                Manage recognized people and their face data
              </p>
            </div>
          </div>
        </div>

        {/* Migration Banner */}
        {localOnlyCount > 0 && (
          <Card className="border-blue-500 bg-blue-50 p-4 dark:bg-blue-950">
            <div className="flex items-start gap-3">
              <Database className="mt-0.5 h-5 w-5 text-blue-600 dark:text-blue-400" />
              <div className="flex-1">
                <h3 className="font-semibold text-blue-900 dark:text-blue-100">
                  Local Data Found
                </h3>
                <p className="mt-1 mb-3 text-sm text-blue-800 dark:text-blue-200">
                  You have {localOnlyCount}{" "}
                  {localOnlyCount === 1 ? "person" : "people"} stored locally
                  that {localOnlyCount === 1 ? "hasn't" : "haven't"} been synced
                  to the server yet. Migrate now to access{" "}
                  {localOnlyCount === 1 ? "them" : "them"} from any device.
                </p>
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleMigrateLocal}
                  disabled={isMigrating}
                >
                  <Database className="mr-2 h-4 w-4" />
                  {isMigrating ? "Migrating..." : "Migrate to Server"}
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Stats Bar */}
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-blue-500" />
                <span className="font-medium">
                  Total People:{" "}
                  <span className="text-blue-600">{mergedPeople.length}</span>
                </span>
              </div>

              {hasLocal && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Database className="h-4 w-4 text-green-500" />
                  <span>
                    {mergedPeople.filter((p) => p.hasLocalData).length} with
                    local images
                  </span>
                </div>
              )}
            </div>

            {mergedPeople.length > 0 && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowClearConfirm(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Clear All Data
              </Button>
            )}
          </div>
        </Card>

        {/* Clear All Confirmation */}
        {showClearConfirm && (
          <Card className="border-red-500 bg-red-50 p-4 dark:bg-red-950">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 text-red-600 dark:text-red-400" />
              <div className="flex-1">
                <h3 className="font-semibold text-red-900 dark:text-red-100">
                  Clear All Data?
                </h3>
                <p className="mt-1 mb-3 text-sm text-red-800 dark:text-red-200">
                  This will permanently delete all {mergedPeople.length}{" "}
                  recognized people and their face data. This action cannot be
                  undone.
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleClearAll}
                  >
                    Yes, Clear All Data
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowClearConfirm(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600"></div>
            <p className="text-gray-600 dark:text-gray-400">
              Loading people...
            </p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && mergedPeople.length === 0 && (
        <Card className="p-12">
          <div className="text-center">
            <Users className="mx-auto mb-4 h-16 w-16 text-gray-400" />
            <h3 className="mb-2 text-xl font-semibold">No People Yet</h3>
            <p className="mb-4 text-gray-600 dark:text-gray-400">
              Start by going to the camera and labeling unknown faces
            </p>
            <Link href="/camera">
              <Button>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Go to Camera
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* People Grid */}
      {!isLoading && mergedPeople.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {mergedPeople.map((person) => (
            <PersonCard
              key={person.id}
              person={person}
              onDeleted={handlePersonDeleted}
              onUpdated={handlePersonUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
