"use client";

/**
 * Panel showing recognized people in the meeting with their notes and AI-generated advice
 */

import { useState } from "react";
import { ChevronDown, ChevronUp, Users } from "lucide-react";
import { PersonInfoPanel } from "~/components/meet/PersonInfoPanel";
import type { RecognitionResult } from "~/lib/face-recognition-manager";

interface RecognizedPeoplePanelProps {
  recognitionResults: RecognitionResult[];
  isMinimized: boolean;
  onToggleMinimize: () => void;
}

export function RecognizedPeoplePanel({
  recognitionResults,
  isMinimized,
  onToggleMinimize,
}: RecognizedPeoplePanelProps) {
  // Filter to only known people (not unknowns)
  const recognizedPeople = recognitionResults.filter((r) => !r.isUnknown && r.person);

  // Group by person to avoid duplicates
  const uniquePeople = recognizedPeople.reduce((acc, result) => {
    const personId = result.person!.id;
    if (!acc.has(personId)) {
      acc.set(personId, result);
    }
    return acc;
  }, new Map<string, RecognitionResult>());

  const peopleArray = Array.from(uniquePeople.values());

  return (
    <div className="border-b border-gray-200">
      {/* Panel Header */}
      <button
        onClick={onToggleMinimize}
        className="flex w-full items-center justify-between bg-purple-50 px-4 py-3 text-sm font-semibold text-purple-900 hover:bg-purple-100"
      >
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4" />
          <span>Recognized People</span>
          <span className="rounded-full bg-purple-200 px-2 py-0.5 text-xs">
            {peopleArray.length}
          </span>
        </div>
        {isMinimized ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronUp className="h-4 w-4" />
        )}
      </button>

      {/* Panel Content */}
      {!isMinimized && (
        <div className="max-h-96 overflow-y-auto p-4">
          {peopleArray.length === 0 ? (
            <div className="text-center text-sm text-muted-foreground py-4">
              No recognized people yet. People you've added to the face database will appear here
              with conversation advice.
            </div>
          ) : (
            <div className="space-y-3">
              {peopleArray.map((result) => (
                <PersonInfoPanel
                  key={result.person!.id}
                  personName={result.person!.name}
                  personFaceId={result.person!.id}
                  meetingContext="Current video call"
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
