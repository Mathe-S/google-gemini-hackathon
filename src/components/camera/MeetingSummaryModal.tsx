"use client";

import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import type { ActionItem, Decision } from "~/lib/action-item-extractor";
import { Mail, Copy, Download, Clock, CheckCircle2, AlertCircle, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { formatDuration, getPriorityColor } from "~/lib/utils/formatting";

interface MeetingSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  meetingId: string;
  participants: string[];
  durationSeconds: number;
  actionItems: ActionItem[];
  decisions: Decision[];
  onExportText: () => void;
  onExportEmail: () => void;
  onCopy: () => Promise<void>;
}

export function MeetingSummaryModal({
  isOpen,
  onClose,
  meetingId,
  participants,
  durationSeconds,
  actionItems,
  decisions,
  onExportText,
  onExportEmail,
  onCopy,
}: MeetingSummaryModalProps) {
  const handleCopy = async () => {
    try {
      await onCopy();
      toast.success("Summary copied to clipboard!");
    } catch (err) {
      toast.error("Failed to copy summary");
    }
  };

  const durationMinutes = Math.floor(durationSeconds / 60);
  const highPriorityCount = actionItems.filter(item => item.priority === "high").length;

  // Calculate items per person
  const itemsPerPerson: Record<string, number> = {};
  actionItems.forEach(item => {
    if (item.assignee) {
      itemsPerPerson[item.assignee] = (itemsPerPerson[item.assignee] || 0) + 1;
    }
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white rounded-lg shadow-xl m-4">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <CheckCircle2 className="h-6 w-6 text-green-500" />
            Meeting Summary
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Meeting Info */}
          <div className="grid grid-cols-2 gap-4">
            <Card className="p-4">
              <div className="flex items-center gap-2 text-gray-600 mb-1">
                <Clock className="h-4 w-4" />
                <span className="text-sm font-medium">Duration</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatDuration(durationSeconds * 1000)}</p>
            </Card>
            
            <Card className="p-4">
              <div className="flex items-center gap-2 text-gray-600 mb-1">
                <Sparkles className="h-4 w-4" />
                <span className="text-sm font-medium">Participants</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{participants.length}</p>
            </Card>
          </div>

          {/* Participants List */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">Meeting Participants:</h3>
            <div className="flex flex-wrap gap-2">
              {participants.map((participant, i) => (
                <span
                  key={i}
                  className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm"
                >
                  {participant}
                </span>
              ))}
            </div>
          </div>

          <div className="border-t border-gray-200" />

          {/* Statistics */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              📊 Meeting Statistics
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <StatCard
                icon={<CheckCircle2 className="h-5 w-5 text-green-500" />}
                label="Action Items"
                value={actionItems.length}
              />
              <StatCard
                icon={<AlertCircle className="h-5 w-5 text-red-500" />}
                label="High Priority"
                value={highPriorityCount}
              />
              <StatCard
                icon={<Sparkles className="h-5 w-5 text-purple-500" />}
                label="Decisions"
                value={decisions.length}
              />
            </div>
          </div>

          {/* Tasks by Person */}
          {Object.keys(itemsPerPerson).length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">Tasks by Person:</h3>
              <div className="flex flex-wrap gap-2">
                {Object.entries(itemsPerPerson).map(([person, count]) => (
                  <span
                    key={person}
                    className="px-3 py-1 bg-purple-50 text-purple-700 rounded-full text-sm"
                  >
                    {person}: {count} {count === 1 ? 'task' : 'tasks'}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-gray-200" />

          {/* Action Items */}
          {actionItems.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold mb-3">✅ Action Items</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {actionItems.map((item, i) => (
                  <Card key={item.id} className="p-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${getPriorityColor(item.priority)}`}
                      >
                        {item.priority.toUpperCase()}
                      </span>
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">
                          {item.assignee || "Unassigned"}
                        </p>
                        <p className="text-gray-700 text-sm">{item.description}</p>
                        {item.deadline && (
                          <p className="text-xs text-gray-500 mt-1">
                            Due: {new Date(item.deadline).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Decisions */}
          {decisions.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold mb-3">🎯 Key Decisions</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {decisions.map((decision, i) => (
                  <Card key={decision.id} className="p-3">
                    <p className="text-gray-800">{decision.description}</p>
                    {decision.participants.length > 0 && (
                      <p className="text-xs text-gray-500 mt-1">
                        Participants: {decision.participants.join(", ")}
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* No Content Message */}
          {actionItems.length === 0 && decisions.length === 0 && (
            <Card className="p-6 text-center">
              <p className="text-gray-500">
                No action items or decisions were captured during this meeting.
              </p>
            </Card>
          )}

          <div className="border-t border-gray-200" />

          {/* Export Options */}
          <div>
            <h3 className="text-lg font-semibold mb-3">📤 Export Summary</h3>
            <div className="grid grid-cols-3 gap-3">
              <Button
                variant="outline"
                onClick={onExportEmail}
                className="flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                Email
              </Button>
              <Button
                variant="outline"
                onClick={handleCopy}
                className="flex items-center gap-2"
              >
                <Copy className="h-4 w-4" />
                Copy
              </Button>
              <Button
                variant="outline"
                onClick={onExportText}
                className="flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Download
              </Button>
            </div>
          </div>

          {/* Meeting ID */}
          <div className="text-xs text-gray-400 text-center">
            Meeting ID: {meetingId}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <Card className="p-4 text-center">
      <div className="flex justify-center mb-2">{icon}</div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-600">{label}</p>
    </Card>
  );
}
