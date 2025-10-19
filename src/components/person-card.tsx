"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { toast } from "sonner";
import { api } from "~/trpc/react";
import {
  Pencil,
  Trash2,
  Check,
  X,
  Calendar,
  Image as ImageIcon,
  AlertCircle,
  Mail,
  Phone,
  Briefcase,
  Building2,
  FileText,
  Eye,
  User,
} from "lucide-react";

// Type for person from database (with optional local data)
export interface Person {
  id: string;
  name: string;
  faceDescriptors: unknown; // Will be number[][] from JSONB
  dateAdded: Date;
  lastSeen: Date | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  company: string | null;
  notes: string | null;
  referenceImages?: string[]; // From local IndexedDB if available
  hasLocalData?: boolean;
}

interface PersonCardProps {
  person: Person;
  onDeleted: () => void;
  onUpdated: () => void;
}

export function PersonCard({ person, onDeleted, onUpdated }: PersonCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // tRPC mutations
  const updateMutation = api.person.update.useMutation({
    onSuccess: () => {
      toast.success(`Updated ${editData.name}`);
      setIsEditing(false);
      onUpdated();
    },
    onError: (error) => {
      console.error("[PersonCard] Error updating person:", error);
      toast.error("Failed to update information");
    },
  });

  const deleteMutation = api.person.delete.useMutation({
    onSuccess: () => {
      toast.success(`Deleted ${person.name}`);
      onDeleted();
    },
    onError: (error) => {
      console.error("[PersonCard] Error deleting person:", error);
      toast.error("Failed to delete person");
    },
  });

  // Edit form state
  const [editData, setEditData] = useState({
    name: person.name,
    email: person.email ?? "",
    phone: person.phone ?? "",
    role: person.role ?? "",
    company: person.company ?? "",
    notes: person.notes ?? "",
  });

  // Format date
  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Handle edit save
  const handleSaveEdit = () => {
    const trimmedName = editData.name.trim();

    if (!trimmedName) {
      toast.error("Name cannot be empty");
      return;
    }

    updateMutation.mutate({
      id: person.id,
      name: trimmedName,
      email: editData.email.trim() || undefined,
      phone: editData.phone.trim() || undefined,
      role: editData.role.trim() || undefined,
      company: editData.company.trim() || undefined,
      notes: editData.notes.trim() || undefined,
    });
  };

  // Handle delete
  const handleDelete = () => {
    deleteMutation.mutate({ id: person.id });
  };

  // Cancel edit
  const handleCancelEdit = () => {
    setEditData({
      name: person.name,
      email: person.email ?? "",
      phone: person.phone ?? "",
      role: person.role ?? "",
      company: person.company ?? "",
      notes: person.notes ?? "",
    });
    setIsEditing(false);
  };

  // Get face descriptor count
  const faceDescriptorCount = Array.isArray(
    person.faceDescriptors as number[][],
  )
    ? (person.faceDescriptors as number[][]).length
    : 0;

  // Check if person has any additional info
  const hasAdditionalInfo =
    (person.email ?? "") !== "" ||
    (person.phone ?? "") !== "" ||
    (person.role ?? "") !== "" ||
    (person.company ?? "") !== "" ||
    (person.notes ?? "") !== "";

  // Get primary image (first reference image from local data)
  const primaryImage =
    person.referenceImages && person.referenceImages.length > 0
      ? person.referenceImages[0]
      : null;

  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-lg">
      {/* Image Section with Gradient Overlay */}
      <div className="relative aspect-square bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-900">
        {primaryImage ? (
          <div className="relative h-full w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={primaryImage}
              alt={person.name}
              className="h-full w-full object-cover"
            />
            {/* Gradient Overlay for better text visibility */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center">
            <User className="h-20 w-20 text-gray-300" />
          </div>
        )}

        {/* Sample Count Badge */}
        <div className="absolute top-3 right-3 flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-md backdrop-blur-sm dark:bg-gray-800/90 dark:text-gray-200">
          <ImageIcon className="h-3 w-3" />
          {faceDescriptorCount}
        </div>

        {/* Name Overlay */}
        <div className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-black/80 to-transparent p-4">
          <h3 className="truncate text-xl font-bold text-white">
            {person.name}
          </h3>
          {person.role && (
            <p className="truncate text-sm text-gray-200">{person.role}</p>
          )}
        </div>
      </div>

      {/* Info Section */}
      <div className="p-4">
        {!isEditing && !isExpanded && (
          <>
            {/* Quick Info */}
            <div className="mb-4 space-y-2">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Calendar className="h-4 w-4 text-gray-400" />
                <span>Added {formatDate(person.dateAdded)}</span>
              </div>
              {person.company && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Building2 className="h-4 w-4 text-gray-400" />
                  <span className="truncate">{person.company}</span>
                </div>
              )}
              {person.email && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Mail className="h-4 w-4 text-gray-400" />
                  <span className="truncate">{person.email}</span>
                </div>
              )}
            </div>

            {/* Actions */}
            {!showDeleteConfirm ? (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsExpanded(true)}
                  className="flex-1"
                >
                  <Eye className="mr-2 h-3 w-3" />
                  {hasAdditionalInfo ? "View More" : "View"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                >
                  <Pencil className="h-3 w-3" />
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                <div className="mb-2 flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 text-red-600" />
                  <p className="text-xs text-red-900">
                    Delete {person.name}? This cannot be undone.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleDelete}
                    disabled={deleteMutation.isPending}
                    className="flex-1"
                  >
                    {deleteMutation.isPending ? "Deleting..." : "Delete"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowDeleteConfirm(false)}
                    disabled={deleteMutation.isPending}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Expanded View */}
        {!isEditing && isExpanded && (
          <>
            <div className="mb-4 space-y-3">
              <h4 className="font-semibold text-gray-900">
                Contact Information
              </h4>

              {person.email && (
                <div className="flex items-start gap-3 rounded-lg bg-gray-50 p-3">
                  <Mail className="mt-0.5 h-4 w-4 text-blue-600" />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-gray-500">Email</p>
                    <p className="text-sm text-gray-900">{person.email}</p>
                  </div>
                </div>
              )}

              {person.phone && (
                <div className="flex items-start gap-3 rounded-lg bg-gray-50 p-3">
                  <Phone className="mt-0.5 h-4 w-4 text-green-600" />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-gray-500">Phone</p>
                    <p className="text-sm text-gray-900">{person.phone}</p>
                  </div>
                </div>
              )}

              {person.role && (
                <div className="flex items-start gap-3 rounded-lg bg-gray-50 p-3">
                  <Briefcase className="mt-0.5 h-4 w-4 text-purple-600" />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-gray-500">Role</p>
                    <p className="text-sm text-gray-900">{person.role}</p>
                  </div>
                </div>
              )}

              {person.company && (
                <div className="flex items-start gap-3 rounded-lg bg-gray-50 p-3">
                  <Building2 className="mt-0.5 h-4 w-4 text-orange-600" />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-gray-500">Company</p>
                    <p className="text-sm text-gray-900">{person.company}</p>
                  </div>
                </div>
              )}

              {person.notes && (
                <div className="flex items-start gap-3 rounded-lg bg-gray-50 p-3">
                  <FileText className="mt-0.5 h-4 w-4 text-gray-600" />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-gray-500">Notes</p>
                    <p className="text-sm whitespace-pre-wrap text-gray-900">
                      {person.notes}
                    </p>
                  </div>
                </div>
              )}

              {!hasAdditionalInfo && (
                <p className="text-center text-sm text-gray-500">
                  No additional information available
                </p>
              )}

              <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3">
                <Calendar className="h-4 w-4 text-gray-400" />
                <div className="flex-1">
                  <p className="text-xs font-medium text-gray-500">Added</p>
                  <p className="text-sm text-gray-900">
                    {formatDate(person.dateAdded)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3">
                <ImageIcon className="h-4 w-4 text-gray-400" />
                <div className="flex-1">
                  <p className="text-xs font-medium text-gray-500">Face Data</p>
                  <p className="text-sm text-gray-900">
                    {faceDescriptorCount} descriptors
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsExpanded(false)}
                className="flex-1"
              >
                Show Less
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={() => {
                  setIsExpanded(false);
                  setIsEditing(true);
                }}
                className="flex-1"
              >
                <Pencil className="mr-2 h-3 w-3" />
                Edit Info
              </Button>
            </div>
          </>
        )}

        {/* Edit Form */}
        {isEditing && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                value={editData.name}
                onChange={(e) =>
                  setEditData({ ...editData, name: e.target.value })
                }
                placeholder="Full name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={editData.email}
                onChange={(e) =>
                  setEditData({ ...editData, email: e.target.value })
                }
                placeholder="email@example.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                type="tel"
                value={editData.phone}
                onChange={(e) =>
                  setEditData({ ...editData, phone: e.target.value })
                }
                placeholder="+1 (555) 000-0000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Input
                id="role"
                value={editData.role}
                onChange={(e) =>
                  setEditData({ ...editData, role: e.target.value })
                }
                placeholder="Software Engineer, Manager, etc."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="company">Company</Label>
              <Input
                id="company"
                value={editData.company}
                onChange={(e) =>
                  setEditData({ ...editData, company: e.target.value })
                }
                placeholder="Company name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={editData.notes}
                onChange={(e) =>
                  setEditData({ ...editData, notes: e.target.value })
                }
                placeholder="Additional notes or details..."
                rows={3}
              />
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleSaveEdit}
                className="flex-1"
                disabled={updateMutation.isPending}
              >
                <Check className="mr-2 h-3 w-3" />
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCancelEdit}
                disabled={updateMutation.isPending}
                className="flex-1"
              >
                <X className="mr-2 h-3 w-3" />
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
