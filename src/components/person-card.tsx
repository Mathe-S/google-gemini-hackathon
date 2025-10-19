"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { toast } from "sonner";
import {
  deletePerson,
  updatePerson,
  type Person,
  type MetadataField,
} from "~/lib/face-database";
import {
  METADATA_TEMPLATES,
  getAvailableTemplates,
  getMetadataTemplate,
} from "~/lib/metadata-config";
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
  Plus,
  Minus,
  MessageSquare,
  Languages,
  Heart,
  MapPin,
  Cake,
  Linkedin,
  Twitter,
  Folder,
  Award,
  Users,
  MessageCircle,
  Target,
  Clock,
  Link,
} from "lucide-react";
import { formatTimestamp } from "~/lib/utils/formatting";

interface PersonCardProps {
  person: Person;
  onDeleted: (personId: string) => void;
  onUpdated: (person: Person) => void;
  linkedNote?: { id: number; personName: string; content: string; personFaceId: string | null } | null;
  onStartLinking?: () => void;
  onUnlink?: () => void;
}

// Icon mapping for dynamic rendering
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  MessageSquare,
  Languages,
  Heart,
  MapPin,
  Cake,
  Linkedin,
  Twitter,
  Folder,
  Award,
  Users,
  MessageCircle,
  Target,
  Clock,
  Phone,
  Mail,
  Briefcase,
  Building2,
  FileText,
};

export function PersonCard({ person, onDeleted, onUpdated, linkedNote, onStartLinking, onUnlink }: PersonCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showAddField, setShowAddField] = useState(false);

  // Edit form state - legacy fields
  const [editData, setEditData] = useState({
    name: person.name,
    email: person.email ?? "",
    phone: person.phone ?? "",
    role: person.role ?? "",
    company: person.company ?? "",
    notes: person.notes ?? "",
  });

  // Edit form state - dynamic metadata
  const [editMetadata, setEditMetadata] = useState<MetadataField[]>(
    person.metadata ?? [],
  );

  // Handle edit save
  const handleSaveEdit = async () => {
    const trimmedName = editData.name.trim();

    if (!trimmedName) {
      toast.error("Name cannot be empty");
      return;
    }

    try {
      // Clean up metadata - remove empty values
      const cleanedMetadata = editMetadata
        .map((field) => ({
          ...field,
          value:
            typeof field.value === "string"
              ? field.value.trim()
              : field.value.filter((v) => v.trim() !== ""),
        }))
        .filter((field) => {
          if (typeof field.value === "string") {
            return field.value !== "";
          }
          return field.value.length > 0;
        });

      await updatePerson(person.id, {
        name: trimmedName,
        email: editData.email.trim() || undefined,
        phone: editData.phone.trim() || undefined,
        role: editData.role.trim() || undefined,
        company: editData.company.trim() || undefined,
        notes: editData.notes.trim() || undefined,
        metadata: cleanedMetadata.length > 0 ? cleanedMetadata : undefined,
      });

      const updatedPerson: Person = {
        ...person,
        name: trimmedName,
        email: editData.email.trim() || undefined,
        phone: editData.phone.trim() || undefined,
        role: editData.role.trim() || undefined,
        company: editData.company.trim() || undefined,
        notes: editData.notes.trim() || undefined,
        metadata: cleanedMetadata.length > 0 ? cleanedMetadata : undefined,
      };
      onUpdated(updatedPerson);

      setIsEditing(false);
      toast.success(`Updated ${trimmedName}`);
    } catch (error) {
      console.error("[PersonCard] Error updating person:", error);
      toast.error("Failed to update information");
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
    setEditData({
      name: person.name,
      email: person.email ?? "",
      phone: person.phone ?? "",
      role: person.role ?? "",
      company: person.company ?? "",
      notes: person.notes ?? "",
    });
    setEditMetadata(person.metadata ?? []);
    setIsEditing(false);
    setShowAddField(false);
  };

  // Add a new metadata field
  const handleAddMetadataField = (templateKey: string) => {
    const template = getMetadataTemplate(templateKey);
    if (!template) return;

    const newField: MetadataField = {
      key: template.key,
      label: template.label,
      type: template.type,
      value: template.type === "tags" ? [] : "",
      icon: template.icon,
    };

    setEditMetadata([...editMetadata, newField]);
    setShowAddField(false);
  };

  // Remove a metadata field
  const handleRemoveMetadataField = (key: string) => {
    setEditMetadata(editMetadata.filter((field) => field.key !== key));
  };

  // Update metadata field value
  const handleUpdateMetadataField = (key: string, value: string | string[]) => {
    setEditMetadata(
      editMetadata.map((field) =>
        field.key === key ? { ...field, value } : field,
      ),
    );
  };

  // Get primary image (first reference image)
  const primaryImage = person.referenceImages[0];

  // Check if person has any additional info
  const hasLegacyInfo =
    (person.email ?? "") !== "" ||
    (person.phone ?? "") !== "" ||
    (person.role ?? "") !== "" ||
    (person.company ?? "") !== "" ||
    (person.notes ?? "") !== "";

  const hasMetadata = (person.metadata?.length ?? 0) > 0;
  const hasAdditionalInfo = hasLegacyInfo || hasMetadata;

  // Get available templates for adding new fields
  const availableTemplates = getAvailableTemplates(
    editMetadata.map((f) => f.key),
  );

  // Render metadata field value
  const renderMetadataValue = (field: MetadataField) => {
    if (field.type === "tags" && Array.isArray(field.value)) {
      return (
        <div className="flex flex-wrap gap-1">
          {field.value.map((tag, idx) => (
            <span
              key={idx}
              className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700"
            >
              {tag}
            </span>
          ))}
        </div>
      );
    }
    return <p className="text-sm whitespace-pre-wrap text-gray-900">{field.value as string}</p>;
  };

  // Get icon component
  const getIcon = (iconName?: string) => {
    if (!iconName) return FileText;
    return ICON_MAP[iconName] ?? FileText;
  };

  return (
    <Card className={`overflow-hidden transition-shadow hover:shadow-lg ${linkedNote ? 'border-green-500 border-2' : ''}`}>
      {/* Image Section with Gradient Overlay */}
      <div className="relative aspect-square bg-gradient-to-br from-blue-50 to-indigo-50">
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

        {/* Linked Status Badge */}
        {linkedNote && (
          <div className="absolute top-2 left-2 bg-green-500 text-white px-2 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
            <Link className="h-3 w-3" />
            Linked
          </div>
        )}

        {/* Sample Count Badge */}
        <div className="absolute top-3 right-3 flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-gray-700 shadow-md backdrop-blur-sm">
          <ImageIcon className="h-3 w-3" />
          {person.faceDescriptors.length}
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
                <span>Added {formatTimestamp(person.dateAdded)}</span>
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
              {/* Show first metadata field as preview */}
              {person.metadata && person.metadata.length > 0 && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  {(() => {
                    const Icon = getIcon(person.metadata[0]!.icon);
                    return <Icon className="h-4 w-4 text-gray-400" />;
                  })()}
                  <span className="truncate">
                    {person.metadata[0]!.label}:{" "}
                    {Array.isArray(person.metadata[0]!.value)
                      ? person.metadata[0]!.value.join(", ")
                      : person.metadata[0]!.value}
                  </span>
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
          </>
        )}

        {/* Expanded View */}
        {!isEditing && isExpanded && (
          <>
            {/* Linking Section */}
            <div className="border-b pb-4 mb-4">
              {linkedNote ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold flex items-center gap-2">
                      <Link className="h-4 w-4 text-green-600" />
                      Linked to Note
                    </h4>
                    {onUnlink && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={onUnlink}
                      >
                        Unlink
                      </Button>
                    )}
                  </div>
                  <Card className="p-3 bg-gray-50">
                    <p className="text-sm font-medium">{linkedNote.personName}</p>
                    <p className="text-xs text-gray-600 mt-1 line-clamp-3">
                      {linkedNote.content}
                    </p>
                  </Card>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">
                    Link this person to a note from your database
                  </p>
                  {onStartLinking && (
                    <Button
                      variant="default"
                      size="sm"
                      onClick={onStartLinking}
                      className="w-full"
                    >
                      <Link className="mr-2 h-4 w-4" />
                      Link to Note
                    </Button>
                  )}
                </div>
              )}
            </div>

            <div className="mb-4 space-y-3">
              <h4 className="font-semibold text-gray-900">Information</h4>

              {/* Legacy Fields */}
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

              {/* Dynamic Metadata Fields */}
              {person.metadata?.map((field) => {
                const Icon = getIcon(field.icon);
                return (
                  <div
                    key={field.key}
                    className="flex items-start gap-3 rounded-lg bg-gray-50 p-3"
                  >
                    <Icon className="mt-0.5 h-4 w-4 text-indigo-600" />
                    <div className="flex-1">
                      <p className="text-xs font-medium text-gray-500">
                        {field.label}
                      </p>
                      {renderMetadataValue(field)}
                    </div>
                  </div>
                );
              })}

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
                    {formatTimestamp(person.dateAdded)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3">
                <ImageIcon className="h-4 w-4 text-gray-400" />
                <div className="flex-1">
                  <p className="text-xs font-medium text-gray-500">Face Data</p>
                  <p className="text-sm text-gray-900">
                    {person.referenceImages.length} images,{" "}
                    {person.faceDescriptors.length} descriptors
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
          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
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

            {/* Legacy Fields */}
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

            {/* Dynamic Metadata Fields */}
            <div className="border-t pt-4">
              <div className="mb-3 flex items-center justify-between">
                <Label className="text-base">Custom Fields</Label>
                {availableTemplates.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddField(!showAddField)}
                  >
                    <Plus className="mr-1 h-3 w-3" />
                    Add Field
                  </Button>
                )}
              </div>

              {/* Add Field Dropdown */}
              {showAddField && availableTemplates.length > 0 && (
                <div className="mb-3 rounded-lg border bg-gray-50 p-3">
                  <p className="mb-2 text-xs font-medium text-gray-600">
                    Select a field to add:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {availableTemplates.map((template) => {
                      const Icon = getIcon(template.icon);
                      return (
                        <Button
                          key={template.key}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleAddMetadataField(template.key)}
                          className="justify-start"
                        >
                          <Icon className="mr-2 h-3 w-3" />
                          {template.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Metadata Field Editors */}
              {editMetadata.map((field) => {
                const template = getMetadataTemplate(field.key);
                const Icon = getIcon(field.icon);

                return (
                  <div
                    key={field.key}
                    className="mb-3 rounded-lg border bg-gray-50 p-3"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-gray-600" />
                        <Label className="text-sm">{field.label}</Label>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveMetadataField(field.key)}
                        className="h-6 w-6 p-0"
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                    </div>

                    {field.type === "text" && (
                      <Input
                        value={field.value as string}
                        onChange={(e) =>
                          handleUpdateMetadataField(field.key, e.target.value)
                        }
                        placeholder={template?.placeholder}
                      />
                    )}

                    {field.type === "multiline" && (
                      <Textarea
                        value={field.value as string}
                        onChange={(e) =>
                          handleUpdateMetadataField(field.key, e.target.value)
                        }
                        placeholder={template?.placeholder}
                        rows={3}
                      />
                    )}

                    {field.type === "date" && (
                      <Input
                        type="date"
                        value={field.value as string}
                        onChange={(e) =>
                          handleUpdateMetadataField(field.key, e.target.value)
                        }
                      />
                    )}

                    {field.type === "tags" && (
                      <div className="space-y-2">
                        <Input
                          placeholder={template?.placeholder ?? "Add tags (comma-separated)"}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              const input = e.currentTarget;
                              const newTag = input.value.trim();
                              if (newTag) {
                                const currentTags = field.value as string[];
                                handleUpdateMetadataField(field.key, [
                                  ...currentTags,
                                  newTag,
                                ]);
                                input.value = "";
                              }
                            }
                          }}
                        />
                        {Array.isArray(field.value) && field.value.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {field.value.map((tag, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700"
                              >
                                {tag}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newTags = (field.value as string[]).filter(
                                      (_: string, i: number) => i !== idx,
                                    );
                                    handleUpdateMetadataField(
                                      field.key,
                                      newTags,
                                    );
                                  }}
                                  className="hover:text-blue-900"
                                >
                                  <X className="h-2 w-2" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {template?.description && (
                      <p className="mt-1 text-xs text-gray-500">
                        {template.description}
                      </p>
                    )}
                  </div>
                );
              })}

              {editMetadata.length === 0 && (
                <p className="text-center text-sm text-gray-500">
                  No custom fields added yet
                </p>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <Button size="sm" onClick={handleSaveEdit} className="flex-1">
                <Check className="mr-2 h-3 w-3" />
                Save Changes
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCancelEdit}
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
