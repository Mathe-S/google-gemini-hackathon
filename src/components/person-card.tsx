"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { toast } from "sonner";
import { deletePerson, updatePerson, type Person } from "~/lib/face-database";
import {
  Pencil,
  Trash2,
  Check,
  X,
  Calendar,
  Image as ImageIcon,
  AlertCircle,
} from "lucide-react";

interface PersonCardProps {
  person: Person;
  onDeleted: (personId: string) => void;
  onUpdated: (person: Person) => void;
}

export function PersonCard({ person, onDeleted, onUpdated }: PersonCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(person.name);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Format date
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  // Handle edit save
  const handleSaveEdit = async () => {
    const trimmedName = editName.trim();

    if (!trimmedName) {
      toast.error("Name cannot be empty");
      return;
    }

    if (trimmedName === person.name) {
      setIsEditing(false);
      return;
    }

    try {
      await updatePerson(person.id, { name: trimmedName });

      const updatedPerson = { ...person, name: trimmedName };
      onUpdated(updatedPerson);

      setIsEditing(false);
      toast.success(`Renamed to ${trimmedName}`);
    } catch (error) {
      console.error("[PersonCard] Error updating person:", error);
      toast.error("Failed to update name");
    }
  };

  // Handle delete
  const handleDelete = async () => {
    try {
      setIsDeleting(true);
      await deletePerson(person.id);
      onDeleted(person.id);
      toast.success(`Deleted ${person.name}`);
    } catch (error) {
      console.error("[PersonCard] Error deleting person:", error);
      toast.error("Failed to delete person");
      setIsDeleting(false);
    }
  };

  // Cancel edit
  const handleCancelEdit = () => {
    setEditName(person.name);
    setIsEditing(false);
  };

  // Get primary image (first reference image)
  const primaryImage = person.referenceImages[0];

  return (
    <Card className="overflow-hidden">
      {/* Image Section */}
      <div className="relative aspect-square bg-gray-100 dark:bg-gray-800">
        {primaryImage ? (
          <img
            src={primaryImage}
            alt={person.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <ImageIcon className="h-16 w-16 text-gray-400" />
          </div>
        )}

        {/* Sample Count Badge */}
        <div className="bg-opacity-70 absolute top-2 right-2 rounded-full bg-black px-3 py-1 text-xs font-medium text-white">
          {person.faceDescriptors.length} samples
        </div>
      </div>

      {/* Info Section */}
      <div className="p-4">
        {/* Name - Editable */}
        {isEditing ? (
          <div className="mb-3">
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveEdit();
                if (e.key === "Escape") handleCancelEdit();
              }}
              className="mb-2"
              autoFocus
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSaveEdit} className="flex-1">
                <Check className="mr-1 h-3 w-3" />
                Save
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCancelEdit}
                className="flex-1"
              >
                <X className="mr-1 h-3 w-3" />
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <h3 className="mb-3 truncate text-lg font-semibold">{person.name}</h3>
        )}

        {/* Metadata */}
        <div className="mb-4 space-y-2 text-sm text-gray-600 dark:text-gray-400">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            <span>Added {formatDate(person.dateAdded)}</span>
          </div>
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4" />
            <span>{person.referenceImages.length} reference images</span>
          </div>
        </div>

        {/* Actions */}
        {!showDeleteConfirm ? (
          <div className="flex gap-2">
            {!isEditing && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="flex-1"
                >
                  <Pencil className="mr-2 h-3 w-3" />
                  Edit
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="flex-1"
                >
                  <Trash2 className="mr-2 h-3 w-3" />
                  Delete
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-950">
            <div className="mb-2 flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 text-red-600 dark:text-red-400" />
              <p className="text-xs text-red-900 dark:text-red-100">
                Delete {person.name}? This cannot be undone.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1"
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
                className="flex-1"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
