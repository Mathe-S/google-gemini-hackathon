"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { toast } from "sonner";
import { getAllPeople, clearAllData, type Person } from "~/lib/face-database";
import { PersonCard } from "~/components/person-card";
import { PersonNoteLinkingDialog } from "~/components/camera/PersonNoteLinkingDialog";
import { AlertCircle, ArrowLeft, Users, Trash2 } from "lucide-react";
import { api, type RouterOutputs } from "~/trpc/react";

type PersonNote = RouterOutputs["person"]["getPersonNotes"][number];

export default function ManagePage() {
  const [people, setPeople] = useState<Person[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [linkingPersonId, setLinkingPersonId] = useState<string | null>(null);
  const [linkingPersonName, setLinkingPersonName] = useState<string>("");

  // tRPC queries and mutations
  const { data: personNotesData, refetch: refetchPersonNotes } = api.person.getPersonNotes.useQuery();

  const linkMutation = api.person.linkToFace.useMutation({
    onSuccess: () => {
      toast.success("Person linked to note successfully");
      void refetchPersonNotes();
      setLinkingPersonId(null);
      setLinkingPersonName("");
    },
    onError: (error) => {
      toast.error(`Failed to link: ${error.message}`);
    },
  });

  const unlinkMutation = api.person.unlinkFromFace.useMutation({
    onSuccess: () => {
      toast.success("Person unlinked from note successfully");
      void refetchPersonNotes();
    },
    onError: (error) => {
      toast.error(`Failed to unlink: ${error.message}`);
    },
  });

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

  // Get linked note for a person
  const getLinkedNote = (personId: string): PersonNote | null => {
    return personNotesData?.find(note => note.personFaceId === personId) ?? null;
  };

  // Handle start linking
  const handleStartLinking = (personId: string, personName: string) => {
    setLinkingPersonId(personId);
    setLinkingPersonName(personName);
  };

  // Handle link
  const handleLink = (noteId: number) => {
    if (!linkingPersonId) return;
    linkMutation.mutate({ noteId, faceId: linkingPersonId });
  };

  // Handle unlink
  const handleUnlink = (noteId: number) => {
    if (confirm("Are you sure you want to unlink this person from their note?")) {
      unlinkMutation.mutate({ noteId });
    }
  };

  // Calculate linked/unlinked counts
  const linkedCount = people.filter(p => getLinkedNote(p.id) !== null).length;
  const unlinkedCount = people.length - linkedCount;

  return (
    <div className="container mx-auto p-8">
      <div className="mb-8 flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="outline" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Home
              </Button>
            </Link>
            <div>
              <h1 className="text-4xl font-bold">People Management</h1>
              <p className="text-gray-600">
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
                {people.length > 0 && (
                  <span className="ml-4 text-sm text-gray-600">
                    Linked: <span className="text-green-600 font-semibold">{linkedCount}</span> |{" "}
                    Unlinked: <span className="text-orange-600 font-semibold">{unlinkedCount}</span>
                  </span>
                )}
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
          <Card className="border-red-500 bg-red-50 p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 text-red-600" />
              <div className="flex-1">
                <h3 className="font-semibold text-red-900">
                  Clear All Data?
                </h3>
                <p className="mt-1 mb-3 text-sm text-red-800">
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
            <p className="text-gray-600">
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
            <p className="mb-4 text-gray-600">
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
          {people.map((person) => {
            const linkedNote = getLinkedNote(person.id);
            return (
              <PersonCard
                key={person.id}
                person={person}
                onDeleted={handlePersonDeleted}
                onUpdated={handlePersonUpdated}
                linkedNote={linkedNote}
                onStartLinking={() => handleStartLinking(person.id, person.name)}
                onUnlink={linkedNote ? () => handleUnlink(linkedNote.id) : undefined}
              />
            );
          })}
        </div>
      )}

      {/* Linking Dialog */}
      <PersonNoteLinkingDialog
        isOpen={linkingPersonId !== null}
        onClose={() => {
          setLinkingPersonId(null);
          setLinkingPersonName("");
        }}
        personName={linkingPersonName}
        personId={linkingPersonId ?? ""}
        personNotes={personNotesData ?? []}
        onLink={handleLink}
      />
    </div>
  );
}
