"use client";

import { useState } from "react";
import { Card } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { ChevronDown, ChevronUp, CheckCircle2, Circle } from "lucide-react";

interface MeetingRemindersPanelProps {
  objectives: string[];
  reminders: string[];
  participants: string[];
  context: string;
  isMinimized: boolean;
  onToggleMinimize: () => void;
  onMarkComplete?: (index: number) => void;
  completedItems?: Set<number>;
}

export function MeetingRemindersPanel({
  objectives,
  reminders,
  participants,
  context,
  isMinimized,
  onToggleMinimize,
  onMarkComplete,
  completedItems = new Set(),
}: MeetingRemindersPanelProps) {
  return (
    <div className="flex h-full flex-col border-b border-gray-200 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 bg-blue-50 p-3">
        <div className="flex items-center gap-2">
          <span className="text-lg">🎯</span>
          <h3 className="font-semibold text-gray-900">Meeting Brief</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleMinimize}
          className="h-8 w-8 p-0"
        >
          {isMinimized ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronUp className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Content */}
      {!isMinimized && (
        <div className="flex-1 overflow-y-auto p-3">
          {/* Objectives Section */}
          {objectives.length > 0 && (
            <div className="mb-4">
              <h4 className="mb-2 text-sm font-semibold text-gray-700">📋 Objectives</h4>
              <ul className="space-y-2">
                {objectives.map((objective, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 rounded-md bg-blue-50 p-2 text-sm"
                  >
                    <button
                      onClick={() => onMarkComplete?.(idx)}
                      className="mt-0.5 flex-shrink-0"
                    >
                      {completedItems.has(idx) ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-gray-400" />
                      )}
                    </button>
                    <span
                      className={
                        completedItems.has(idx)
                          ? "text-gray-500 line-through"
                          : "text-gray-800"
                      }
                    >
                      {objective}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Reminders Section */}
          {reminders.length > 0 && (
            <div className="mb-4">
              <h4 className="mb-2 text-sm font-semibold text-gray-700">⏰ Remember to Discuss</h4>
              <ul className="space-y-2">
                {reminders.map((reminder, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 rounded-md bg-yellow-50 p-2 text-sm"
                  >
                    <button
                      onClick={() => onMarkComplete?.(objectives.length + idx)}
                      className="mt-0.5 flex-shrink-0"
                    >
                      {completedItems.has(objectives.length + idx) ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-yellow-600" />
                      )}
                    </button>
                    <span
                      className={
                        completedItems.has(objectives.length + idx)
                          ? "text-gray-500 line-through"
                          : "text-gray-800"
                      }
                    >
                      {reminder}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Participants Section */}
          {participants.length > 0 && (
            <div className="mb-4">
              <h4 className="mb-2 text-sm font-semibold text-gray-700">👥 Participants</h4>
              <div className="flex flex-wrap gap-2">
                {participants.map((participant, idx) => (
                  <span
                    key={idx}
                    className="rounded-full bg-purple-100 px-3 py-1 text-xs font-medium text-purple-800"
                  >
                    {participant}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Context Section */}
          {context && (
            <div className="mb-4">
              <h4 className="mb-2 text-sm font-semibold text-gray-700">📝 Context</h4>
              <p className="rounded-md bg-gray-50 p-2 text-sm text-gray-700">
                {context}
              </p>
            </div>
          )}

          {/* Empty state */}
          {objectives.length === 0 && reminders.length === 0 && participants.length === 0 && !context && (
            <div className="flex h-full items-center justify-center text-center text-sm text-gray-500">
              <div>
                <p className="mb-2">No pre-meeting brief set</p>
                <p className="text-xs">Set a brief before your next call to get contextual reminders</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
