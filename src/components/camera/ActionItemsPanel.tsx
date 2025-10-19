"use client";

import { useState } from "react";
import { PanelHeader } from "./PanelHeader";
import { CheckSquare, Clock, AlertCircle, Users, Calendar, Sparkles } from "lucide-react";
import type { ActionItem, Decision, NextMeeting } from "~/lib/action-item-extractor";

interface ActionItemsPanelProps {
  isMinimized: boolean;
  onToggleMinimize: () => void;
  actionItems: ActionItem[];
  decisions: Decision[];
  nextMeeting: NextMeeting | null;
  isExtracting: boolean;
  confidence: number;
}

export function ActionItemsPanel({
  isMinimized,
  onToggleMinimize,
  actionItems,
  decisions,
  nextMeeting,
  isExtracting,
  confidence,
}: ActionItemsPanelProps) {
  const [completedItems, setCompletedItems] = useState<Set<string>>(new Set());

  const toggleComplete = (itemId: string) => {
    setCompletedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const formatDate = (date: Date | null, text: string | null) => {
    if (date) {
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      if (date.toDateString() === today.toDateString()) {
        return "Today";
      } else if (date.toDateString() === tomorrow.toDateString()) {
        return "Tomorrow";
      } else {
        return date.toLocaleDateString([], { month: "short", day: "numeric" });
      }
    }
    return text || "No deadline";
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "text-red-600 bg-red-50 border-red-200";
      case "medium":
        return "text-orange-600 bg-orange-50 border-orange-200";
      case "low":
        return "text-blue-600 bg-blue-50 border-blue-200";
      default:
        return "text-gray-600 bg-gray-50 border-gray-200";
    }
  };

  const getConfidenceBadge = (confidence: string) => {
    const colors = {
      high: "bg-green-100 text-green-700",
      medium: "bg-yellow-100 text-yellow-700",
      low: "bg-gray-100 text-gray-600",
    };
    return colors[confidence as keyof typeof colors] || colors.low;
  };

  if (isMinimized) {
    return (
      <div className="border-b border-gray-200 bg-white">
        <PanelHeader
          title={`Action Items (${actionItems.length})`}
          icon={<CheckSquare className="h-4 w-4 text-purple-600" />}
          isMinimized={isMinimized}
          onToggleMinimize={onToggleMinimize}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <PanelHeader
        title="Action Items"
        icon={<CheckSquare className="h-4 w-4 text-purple-600" />}
        isMinimized={isMinimized}
        onToggleMinimize={onToggleMinimize}
      />

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Extraction Status */}
        {isExtracting && (
          <div className="flex items-center gap-2 rounded-lg bg-purple-50 p-3 text-sm text-purple-800">
            <Sparkles className="h-4 w-4 animate-pulse" />
            Analyzing transcript for action items...
          </div>
        )}

        {/* Confidence Indicator */}
        {confidence > 0 && !isExtracting && (
          <div className="text-xs text-gray-500 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            Extraction confidence: {Math.round(confidence * 100)}%
          </div>
        )}

        {/* Action Items */}
        {actionItems.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <CheckSquare className="h-4 w-4" />
              Tasks ({actionItems.length})
            </h3>
            {actionItems.map((item) => {
              const isCompleted = completedItems.has(item.id);
              return (
                <div
                  key={item.id}
                  className={`rounded-lg border p-3 transition-all ${
                    isCompleted
                      ? "bg-gray-50 border-gray-200 opacity-60"
                      : "bg-white border-purple-200 hover:border-purple-300"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <button
                      onClick={() => toggleComplete(item.id)}
                      className={`mt-0.5 h-5 w-5 rounded border-2 flex items-center justify-center transition-colors ${
                        isCompleted
                          ? "bg-purple-600 border-purple-600"
                          : "border-gray-300 hover:border-purple-400"
                      }`}
                    >
                      {isCompleted && (
                        <CheckSquare className="h-3 w-3 text-white" />
                      )}
                    </button>
                    <div className="flex-1 space-y-2">
                      <p className={`text-sm font-medium ${isCompleted ? "line-through text-gray-500" : "text-gray-900"}`}>
                        {item.description}
                      </p>

                      {/* Metadata */}
                      <div className="flex flex-wrap gap-2 text-xs">
                        {/* Assignee */}
                        {item.assignee && (
                          <span className={`px-2 py-0.5 rounded-full ${getConfidenceBadge(item.assigneeConfidence)}`}>
                            👤 {item.assignee}
                          </span>
                        )}

                        {/* Deadline */}
                        {(item.deadline || item.deadlineText) && (
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDate(item.deadline, item.deadlineText)}
                          </span>
                        )}

                        {/* Priority */}
                        <span className={`px-2 py-0.5 rounded-full border ${getPriorityColor(item.priority)}`}>
                          {item.priority.toUpperCase()}
                        </span>
                      </div>

                      {/* Context */}
                      {item.context && (
                        <p className="text-xs text-gray-500 italic">
                          Context: {item.context}
                        </p>
                      )}

                      {/* Source Quote */}
                      {item.sourceText && (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-gray-400 hover:text-gray-600">
                            View source
                          </summary>
                          <p className="mt-1 text-gray-600 italic border-l-2 border-gray-200 pl-2">
                            "{item.sourceText}"
                          </p>
                        </details>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Decisions */}
        {decisions.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              Decisions ({decisions.length})
            </h3>
            {decisions.map((decision) => (
              <div
                key={decision.id}
                className="rounded-lg border border-green-200 bg-green-50 p-3"
              >
                <p className="text-sm font-medium text-gray-900 mb-2">
                  {decision.description}
                </p>
                
                {decision.participants.length > 0 && (
                  <div className="flex items-center gap-1 text-xs text-gray-600 mb-1">
                    <Users className="h-3 w-3" />
                    {decision.participants.join(", ")}
                  </div>
                )}

                {decision.context && (
                  <p className="text-xs text-gray-500 italic">
                    Context: {decision.context}
                  </p>
                )}

                {decision.sourceText && (
                  <details className="text-xs mt-2">
                    <summary className="cursor-pointer text-gray-400 hover:text-gray-600">
                      View source
                    </summary>
                    <p className="mt-1 text-gray-600 italic border-l-2 border-gray-200 pl-2">
                      "{decision.sourceText}"
                    </p>
                  </details>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Next Meeting */}
        {nextMeeting && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Next Meeting
            </h3>
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-2">
              {(nextMeeting.suggestedDate || nextMeeting.suggestedDateText) && (
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <span className="font-medium">
                    {formatDate(nextMeeting.suggestedDate, nextMeeting.suggestedDateText)}
                  </span>
                </div>
              )}

              {nextMeeting.participants.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Users className="h-3 w-3" />
                  {nextMeeting.participants.join(", ")}
                </div>
              )}

              {nextMeeting.agenda.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-gray-700">Agenda:</p>
                  <ul className="text-xs text-gray-600 space-y-0.5 pl-4">
                    {nextMeeting.agenda.map((item, idx) => (
                      <li key={idx} className="list-disc">{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Empty State */}
        {actionItems.length === 0 && decisions.length === 0 && !nextMeeting && !isExtracting && (
          <div className="flex h-full items-center justify-center text-gray-500">
            <div className="text-center space-y-2">
              <CheckSquare className="h-8 w-8 mx-auto text-gray-400" />
              <p className="text-sm">No action items detected yet</p>
              <p className="text-xs text-gray-400">
                Action items will appear as the meeting progresses
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
