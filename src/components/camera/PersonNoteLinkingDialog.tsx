"use client";

import { useState, useMemo } from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Card } from "~/components/ui/card";
import { Search, Link as LinkIcon, X } from "lucide-react";

interface PersonNoteLinkingDialogProps {
  isOpen: boolean;
  onClose: () => void;
  personName: string;
  personId: string;
  personNotes: Array<{
    id: number;
    personName: string;
    content: string;
    createdAt: Date;
    personFaceId: string | null;
  }>;
  onLink: (noteId: number) => void;
}

export function PersonNoteLinkingDialog({
  isOpen,
  onClose,
  personName,
  personId,
  personNotes,
  onLink,
}: PersonNoteLinkingDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);

  // Filter notes by search query
  const filteredNotes = useMemo(() => {
    if (!searchQuery.trim()) return personNotes;
    const query = searchQuery.toLowerCase();
    return personNotes.filter((note) =>
      note.personName.toLowerCase().includes(query)
    );
  }, [personNotes, searchQuery]);

  // Suggested matches (same name, case-insensitive)
  const suggestedMatches = useMemo(() => {
    return filteredNotes.filter(
      (note) =>
        note.personName.toLowerCase() === personName.toLowerCase() &&
        !note.personFaceId
    );
  }, [filteredNotes, personName]);

  // Available notes (unlinked, not in suggested)
  const availableNotes = useMemo(() => {
    return filteredNotes.filter(
      (note) =>
        !note.personFaceId &&
        note.personName.toLowerCase() !== personName.toLowerCase()
    );
  }, [filteredNotes, personName]);

  // Already linked notes
  const linkedNotes = useMemo(() => {
    return filteredNotes.filter((note) => note.personFaceId !== null);
  }, [filteredNotes]);

  const handleLink = (noteId: number) => {
    onLink(noteId);
    setSelectedNoteId(null);
    setSearchQuery("");
    onClose();
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const truncateContent = (content: string, maxLength = 150) => {
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength) + "...";
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative w-full max-w-2xl max-h-[80vh] overflow-y-auto bg-white rounded-lg shadow-xl m-4">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between z-10">
          <h2 className="text-2xl font-bold">Link {personName} to Note</h2>
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="rounded-full"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Search Input */}
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search notes by person name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="space-y-4">
          {/* Suggested Matches Section */}
          {suggestedMatches.length > 0 && (
            <div>
              <h3 className="font-semibold text-sm text-green-600 mb-2">
                Suggested Matches
              </h3>
              <div className="space-y-2">
                {suggestedMatches.map((note) => (
                  <Card
                    key={note.id}
                    className={`p-4 cursor-pointer hover:shadow-md transition-shadow ${
                      selectedNoteId === note.id
                        ? "border-blue-500 border-2"
                        : ""
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold">{note.personName}</h4>
                        <p className="text-xs text-gray-500 mt-1">
                          Created: {formatDate(note.createdAt)}
                        </p>
                        {note.content && (
                          <p className="text-sm text-gray-700 mt-2">
                            {truncateContent(note.content)}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleLink(note.id)}
                        className="ml-4"
                      >
                        <LinkIcon className="mr-1 h-3 w-3" />
                        Link
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Available Notes Section */}
          {availableNotes.length > 0 && (
            <div>
              <h3 className="font-semibold text-sm text-gray-700 mb-2">
                All Available Notes
              </h3>
              <div className="space-y-2">
                {availableNotes.map((note) => (
                  <Card
                    key={note.id}
                    className={`p-4 cursor-pointer hover:shadow-md transition-shadow ${
                      selectedNoteId === note.id
                        ? "border-blue-500 border-2"
                        : ""
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold">{note.personName}</h4>
                        <p className="text-xs text-gray-500 mt-1">
                          Created: {formatDate(note.createdAt)}
                        </p>
                        {note.content && (
                          <p className="text-sm text-gray-700 mt-2">
                            {truncateContent(note.content)}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleLink(note.id)}
                        className="ml-4"
                      >
                        <LinkIcon className="mr-1 h-3 w-3" />
                        Link
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Already Linked Notes Section */}
          {linkedNotes.length > 0 && (
            <div>
              <h3 className="font-semibold text-sm text-gray-500 mb-2">
                Already Linked
              </h3>
              <div className="space-y-2">
                {linkedNotes.map((note) => (
                  <Card key={note.id} className="p-4 bg-gray-50 opacity-60">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold">{note.personName}</h4>
                        <p className="text-xs text-gray-500 mt-1">
                          Created: {formatDate(note.createdAt)}
                        </p>
                        {note.content && (
                          <p className="text-sm text-gray-700 mt-2">
                            {truncateContent(note.content)}
                          </p>
                        )}
                      </div>
                      <Button size="sm" disabled className="ml-4">
                        Already Linked
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* No Results */}
          {filteredNotes.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <p>No person notes found.</p>
              {searchQuery && (
                <p className="text-sm mt-2">
                  Try adjusting your search query.
                </p>
              )}
            </div>
          )}

          {/* No Available Notes */}
          {filteredNotes.length > 0 &&
            suggestedMatches.length === 0 &&
            availableNotes.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <p>All matching notes are already linked.</p>
              </div>
            )}
        </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t p-6 flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
