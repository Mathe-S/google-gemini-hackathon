"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { toast } from "sonner";
import { getAllPeople, clearAllData, type Person } from "~/lib/face-database";
import { PersonCard } from "~/components/person-card";
import { AlertCircle, ArrowLeft, Users, Trash2 } from "lucide-react";

export default function ManagePage() {
  const [people, setPeople] = useState<Person[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Load people from database
  const loadPeople = async () => {
    try {
      setIsLoading(true);
      const allPeople = await getAllPeople();
      setPeople(allPeople);
    } catch (error) {
      console.error("[Manage] Error loading people:", error);
      toast.error("Failed to load people");
    } finally {
      setIsLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    void loadPeople();
  }, []);

  // Handle clearing all data
  const handleClearAll = async () => {
    try {
      await clearAllData();
      setPeople([]);
      setShowClearConfirm(false);
      toast.success("All data cleared successfully");
    } catch (error) {
      console.error("[Manage] Error clearing data:", error);
      toast.error("Failed to clear data");
    }
  };

  // Handle person deleted
  const handlePersonDeleted = (personId: string) => {
    setPeople((prev) => prev.filter((p) => p.id !== personId));
  };

  // Handle person updated
  const handlePersonUpdated = (updatedPerson: Person) => {
    setPeople((prev) =>
      prev.map((p) => (p.id === updatedPerson.id ? updatedPerson : p)),
    );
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

        {/* Stats Bar */}
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-blue-500" />
              <span className="font-medium">
                Total People:{" "}
                <span className="text-blue-600">{people.length}</span>
              </span>
            </div>

            {people.length > 0 && (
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
                  This will permanently delete all {people.length} recognized
                  people and their face data. This action cannot be undone.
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
      {!isLoading && people.length === 0 && (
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
      {!isLoading && people.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {people.map((person) => (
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
