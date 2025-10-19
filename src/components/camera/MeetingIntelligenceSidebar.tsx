"use client";

/**
 * Real-Time Meeting Intelligence Sidebar
 * Displays action items and decisions as they're detected during video calls
 */

import { useState, useEffect, useRef } from "react";
import { X, ChevronLeft, ChevronRight, Download, Mail, Copy, CheckSquare, AlertCircle, Clock, Users, Sparkles, CheckCircle2, Circle } from "lucide-react";
import { Button } from "~/components/ui/button";
import type { ActionItem, Decision } from "~/lib/action-item-extractor";
import { formatDate, getPriorityColor } from "~/lib/utils/formatting";

interface Participant {
  id: string;
  name: string;
  photoUrl?: string;
}

interface MeetingIntelligenceSidebarProps {
  actionItems: ActionItem[];
  decisions: Decision[];
  participants: Participant[];
  isProcessing: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onExport?: () => void;
  onEmail?: () => void;
  onCopy?: () => void;
  className?: string;
}

export function MeetingIntelligenceSidebar({
  actionItems,
  decisions,
  participants,
  isProcessing,
  isCollapsed = false,
  onToggleCollapse,
  onExport,
  onEmail,
  onCopy,
  className = "",
}: MeetingIntelligenceSidebarProps) {
  const [completedItems, setCompletedItems] = useState<Set<string>>(new Set());
  const [newItemIds, setNewItemIds] = useState<Set<string>>(new Set());
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const previousItemCountRef = useRef(0);

  // Track new items and auto-scroll
  useEffect(() => {
    if (actionItems.length > previousItemCountRef.current) {
      const newItems = actionItems.slice(previousItemCountRef.current);
      const newIds = new Set(newItems.map(item => item.id));
      setNewItemIds(newIds);

      // Auto-scroll to bottom when new items added
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({
          top: scrollContainerRef.current.scrollHeight,
          behavior: "smooth",
        });
      }

      // Remove "new" indicator after 3 seconds
      setTimeout(() => {
        setNewItemIds(prev => {
          const updated = new Set(prev);
          newIds.forEach(id => updated.delete(id));
          return updated;
        });
      }, 3000);
    }
    previousItemCountRef.current = actionItems.length;
  }, [actionItems]);

  // Toggle item completion
  const toggleComplete = (itemId: string) => {
    setCompletedItems(prev => {
      const updated = new Set(prev);
      if (updated.has(itemId)) {
        updated.delete(itemId);
      } else {
        updated.add(itemId);
      }
      return updated;
    });
  };

  // Get participant info
  const getParticipant = (name: string | null): Participant | null => {
    if (!name) return null;
    return participants.find(p => p.name === name) || null;
  };

  // Priority color mapping
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-100 text-red-700 border-red-300";
      case "medium":
        return "bg-yellow-100 text-yellow-700 border-yellow-300";
      case "low":
        return "bg-green-100 text-green-700 border-green-300";
      default:
        return "bg-gray-100 text-gray-700 border-gray-300";
    }
  };

  // Format time ago
  const formatTimeAgo = (date: Date) => {
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return "just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ago`;
  };

  // Collapsed mobile view
  if (isCollapsed) {
    return (
      <div className={`fixed right-0 top-1/2 -translate-y-1/2 z-50 ${className}`}>
        <Button
          onClick={onToggleCollapse}
          className="rounded-l-lg rounded-r-none bg-gradient-to-br from-purple-600 to-blue-600 text-white shadow-lg hover:from-purple-700 hover:to-blue-700"
          size="lg"
        >
          <div className="flex flex-col items-center gap-1 py-2">
            <Sparkles className="h-5 w-5" />
            <span className="text-xs font-semibold">Meeting</span>
            <span className="text-xs font-semibold">Intel</span>
            {actionItems.length > 0 && (
              <span className="mt-1 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-purple-600">
                {actionItems.length}
              </span>
            )}
            <ChevronLeft className="mt-1 h-4 w-4" />
          </div>
        </Button>
      </div>
    );
  }

  return (
    <div
      className={`fixed right-0 top-0 bottom-0 w-[350px] bg-white/95 backdrop-blur-sm border-l border-gray-200 shadow-2xl flex flex-col z-40 ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 bg-gradient-to-r from-purple-600 to-blue-600 p-4 text-white">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" />
          <h2 className="text-lg font-bold">Meeting Intelligence</h2>
        </div>
        {onToggleCollapse && (
          <Button
            onClick={onToggleCollapse}
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/20"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Processing Indicator */}
      {isProcessing && (
        <div className="flex items-center gap-2 bg-purple-50 px-4 py-2 text-sm text-purple-700">
          <div className="h-2 w-2 animate-pulse rounded-full bg-purple-600" />
          Analyzing conversation...
        </div>
      )}

      {/* Scrollable Content */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-4"
      >
        {/* Action Items Section */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-purple-600" />
              <h3 className="font-semibold text-gray-900">Action Items</h3>
              {actionItems.length > 0 && (
                <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-bold text-purple-700">
                  {actionItems.length}
                </span>
              )}
            </div>
          </div>

          {actionItems.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed border-gray-200 p-6 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-gray-300" />
              <p className="mt-2 text-sm text-gray-500">
                No action items yet
              </p>
              <p className="text-xs text-gray-400">
                They'll appear here as detected
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {actionItems.map((item) => {
                const isCompleted = completedItems.has(item.id);
                const isNew = newItemIds.has(item.id);
                const participant = getParticipant(item.assignee);

                return (
                  <div
                    key={item.id}
                    className={`group relative rounded-lg border p-3 transition-all duration-300 ${
                      isNew
                        ? "animate-fade-in border-purple-300 bg-purple-50 shadow-md"
                        : isCompleted
                        ? "border-gray-200 bg-gray-50 opacity-60"
                        : "border-gray-200 bg-white hover:border-purple-200 hover:shadow-sm"
                    }`}
                  >
                    {/* New badge */}
                    {isNew && (
                      <div className="absolute -top-2 -right-2 rounded-full bg-purple-600 px-2 py-0.5 text-xs font-bold text-white shadow-lg">
                        NEW
                      </div>
                    )}

                    <div className="flex gap-3">
                      {/* Checkbox */}
                      <button
                        onClick={() => toggleComplete(item.id)}
                        className="mt-0.5 flex-shrink-0"
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="h-5 w-5 text-green-600" />
                        ) : (
                          <Circle className="h-5 w-5 text-gray-400 group-hover:text-purple-500" />
                        )}
                      </button>

                      <div className="flex-1 space-y-2">
                        {/* Task description */}
                        <p
                          className={`text-sm font-medium leading-snug ${
                            isCompleted
                              ? "text-gray-500 line-through"
                              : "text-gray-900"
                          }`}
                        >
                          {item.description}
                        </p>

                        {/* Metadata row */}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {/* Assignee */}
                          {item.assignee && (
                            <div className="flex items-center gap-1.5 rounded-full bg-blue-50 px-2 py-1">
                              {participant?.photoUrl ? (
                                <img
                                  src={participant.photoUrl}
                                  alt={item.assignee}
                                  className="h-4 w-4 rounded-full object-cover"
                                />
                              ) : (
                                <Users className="h-3 w-3 text-blue-600" />
                              )}
                              <span className="font-medium text-blue-700">
                                {item.assignee}
                              </span>
                            </div>
                          )}

                          {/* Priority */}
                          <span
                            className={`rounded-full border px-2 py-1 font-semibold ${getPriorityColor(
                              item.priority
                            )}`}
                          >
                            {item.priority.toUpperCase()}
                          </span>

                          {/* Due date */}
                          {(item.deadline || item.deadlineText) && (
                            <div className="flex items-center gap-1 text-gray-600">
                              <Clock className="h-3 w-3" />
                              <span>
                                {formatDate(item.deadline, item.deadlineText)}
                              </span>
                            </div>
                          )}

                          {/* Timestamp */}
                          <span className="text-gray-400">
                            {formatTimeAgo(item.extractedAt)}
                          </span>
                        </div>

                        {/* Context (expandable) */}
                        {item.context && (
                          <details className="text-xs text-gray-500">
                            <summary className="cursor-pointer hover:text-gray-700">
                              Context
                            </summary>
                            <p className="mt-1 italic">{item.context}</p>
                          </details>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Decisions Section */}
        {decisions.length > 0 && (
          <div>
            <div className="mb-3 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-green-600" />
              <h3 className="font-semibold text-gray-900">Key Decisions</h3>
              <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700">
                {decisions.length}
              </span>
            </div>

            <div className="space-y-2">
              {decisions.map((decision) => (
                <div
                  key={decision.id}
                  className="rounded-lg border border-green-200 bg-green-50 p-3"
                >
                  <p className="text-sm font-medium text-gray-900">
                    {decision.description}
                  </p>
                  {decision.participants.length > 0 && (
                    <div className="mt-2 flex items-center gap-1 text-xs text-gray-600">
                      <Users className="h-3 w-3" />
                      <span>{decision.participants.join(", ")}</span>
                    </div>
                  )}
                  <span className="mt-1 block text-xs text-gray-400">
                    {formatTimeAgo(decision.extractedAt)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {actionItems.length === 0 && decisions.length === 0 && !isProcessing && (
          <div className="flex h-full items-center justify-center text-center">
            <div className="space-y-3">
              <Sparkles className="mx-auto h-12 w-12 text-gray-300" />
              <p className="text-sm font-medium text-gray-600">
                Start your meeting
              </p>
              <p className="text-xs text-gray-400">
                Action items and decisions will appear here automatically
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="border-t border-gray-200 bg-gray-50 p-4">
        <div className="space-y-2">
          {/* Primary Actions Row */}
          <div className="flex gap-2">
            {onExport && (
              <Button
                onClick={onExport}
                variant="outline"
                className="flex-1"
                disabled={actionItems.length === 0 && decisions.length === 0}
                title="Download as text file"
              >
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
            )}
            {onEmail && (
              <Button
                onClick={onEmail}
                variant="outline"
                className="flex-1"
                disabled={actionItems.length === 0 && decisions.length === 0}
                title="Send via email"
              >
                <Mail className="mr-2 h-4 w-4" />
                Email
              </Button>
            )}
          </div>
          
          {/* Copy to Clipboard Button */}
          {onCopy && (
            <Button
              onClick={onCopy}
              variant="outline"
              className="w-full border-purple-200 hover:bg-purple-50 hover:border-purple-300"
              disabled={actionItems.length === 0 && decisions.length === 0}
              title="Copy summary to clipboard"
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy to Clipboard
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// Animation styles (add to global CSS or Tailwind config)
const styles = `
@keyframes fade-in {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in {
  animation: fade-in 0.3s ease-out;
}
`;
