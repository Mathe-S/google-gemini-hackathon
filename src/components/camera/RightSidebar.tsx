"use client";

/**
 * Right sidebar containing all meeting panels
 * Extracted from main camera page for better organization
 */

import { MeetingRemindersPanel } from "./MeetingRemindersPanel";
import { TranscriptPanel, type TranscriptMessage } from "./TranscriptPanel";
import { ActionItemsPanel } from "./ActionItemsPanel";
import { AgentRecommendationsPanel, type Agent } from "./AgentRecommendationsPanel";
import { NewPeoplePanel, type DetectedPerson } from "./NewPeoplePanel";
import { RecognizedPeoplePanel } from "./RecognizedPeoplePanel";
import type { ExtractionResult } from "~/lib/action-item-extractor";
import type { RecognitionResult } from "~/lib/face-recognition-manager";

interface ParsedBrief {
  objectives: string[];
  reminders: string[];
  participants: string[];
  context: string;
}

interface PanelStates {
  transcript: { isMinimized: boolean; setIsMinimized: (value: boolean) => void };
  agents: { isMinimized: boolean; setIsMinimized: (value: boolean) => void };
  newPeople: { isMinimized: boolean; setIsMinimized: (value: boolean) => void };
  recognizedPeople: { isMinimized: boolean; setIsMinimized: (value: boolean) => void };
  reminders: { isMinimized: boolean; setIsMinimized: (value: boolean) => void };
  actionItems: { isMinimized: boolean; setIsMinimized: (value: boolean) => void };
}

interface RightSidebarProps {
  // Brief data
  parsedBrief: ParsedBrief | null;
  completedItems: Set<number>;
  onMarkComplete: (index: number) => void;

  // Transcript
  transcriptMessages: TranscriptMessage[];
  localUserId: string;
  remoteUserId: string;

  // Action items
  actionItemExtraction: ExtractionResult | null;
  isExtractingActions: boolean;

  // Agents
  recommendedAgents: Agent[];
  userId: string;

  // New people
  detectedPeople: DetectedPerson[];
  expectedParticipants: string[];
  onNamePerson: (personId: string, name: string) => Promise<void>;
  onDismissPerson: (personId: string) => void;
  onDismissAll?: () => Promise<void>;
  cameraActive: boolean;
  videoRef?: React.RefObject<HTMLVideoElement | null>;

  // Recognized people
  recognizedPeople: RecognitionResult[];

  // Panel states
  panels: PanelStates;
}

export function RightSidebar({
  parsedBrief,
  completedItems,
  onMarkComplete,
  transcriptMessages,
  localUserId,
  remoteUserId,
  actionItemExtraction,
  isExtractingActions,
  recommendedAgents,
  userId,
  detectedPeople,
  expectedParticipants,
  onNamePerson,
  onDismissPerson,
  onDismissAll,
  cameraActive,
  videoRef,
  recognizedPeople,
  panels,
}: RightSidebarProps) {
  return (
    <div className="flex w-96 flex-col border-l border-gray-200 bg-white">
      {/* Meeting Reminders Panel - Shows pre-meeting brief */}
      {parsedBrief && (
        <div className={panels.reminders.isMinimized ? "h-auto" : "flex-1 overflow-y-auto"}>
          <MeetingRemindersPanel
            objectives={parsedBrief.objectives}
            reminders={parsedBrief.reminders}
            participants={parsedBrief.participants}
            context={parsedBrief.context}
            isMinimized={panels.reminders.isMinimized}
            onToggleMinimize={() => panels.reminders.setIsMinimized(!panels.reminders.isMinimized)}
            onMarkComplete={onMarkComplete}
            completedItems={completedItems}
          />
        </div>
      )}

      {/* Transcript Panel */}
      <div className={panels.transcript.isMinimized ? "h-auto border-t border-gray-200" : "flex-1 overflow-y-auto border-t border-gray-200"}>
        <TranscriptPanel
          messages={transcriptMessages}
          isMinimized={panels.transcript.isMinimized}
          onToggleMinimize={() => panels.transcript.setIsMinimized(!panels.transcript.isMinimized)}
          localUserId={localUserId}
          remoteUserId={remoteUserId}
        />
      </div>

      {/* Action Items Panel */}
      <div className={panels.actionItems.isMinimized ? "h-auto border-t border-gray-200" : "flex-1 overflow-y-auto border-t border-gray-200"}>
        <ActionItemsPanel
          isMinimized={panels.actionItems.isMinimized}
          onToggleMinimize={() => panels.actionItems.setIsMinimized(!panels.actionItems.isMinimized)}
          actionItems={actionItemExtraction?.actionItems || []}
          decisions={actionItemExtraction?.decisions || []}
          nextMeeting={actionItemExtraction?.nextMeeting || null}
          isExtracting={isExtractingActions}
          confidence={actionItemExtraction?.confidence || 0}
        />
      </div>

      {/* Agent Recommendations Panel */}
      <div className={panels.agents.isMinimized ? "h-auto border-t border-gray-200" : "flex-1 overflow-y-auto border-t border-gray-200"}>
        <AgentRecommendationsPanel
          isMinimized={panels.agents.isMinimized}
          onToggleMinimize={() => panels.agents.setIsMinimized(!panels.agents.isMinimized)}
          userId={userId}
          agents={recommendedAgents}
        />
      </div>

      {/* Recognized People Panel - Shows known people with notes and advice */}
      <div className={panels.recognizedPeople.isMinimized ? "h-auto border-t border-gray-200" : "flex-1 overflow-y-auto border-t border-gray-200"}>
        <RecognizedPeoplePanel
          isMinimized={panels.recognizedPeople.isMinimized}
          onToggleMinimize={() => panels.recognizedPeople.setIsMinimized(!panels.recognizedPeople.isMinimized)}
          recognitionResults={recognizedPeople}
        />
      </div>

      {/* New People Detection Panel */}
      <div className={panels.newPeople.isMinimized ? "h-auto border-t border-gray-200" : "flex-1 overflow-y-auto border-t border-gray-200"}>
        <NewPeoplePanel
          isMinimized={panels.newPeople.isMinimized}
          onToggleMinimize={() => panels.newPeople.setIsMinimized(!panels.newPeople.isMinimized)}
          videoRef={videoRef}
          enabled={cameraActive}
          expectedParticipants={expectedParticipants}
          detectedPeople={detectedPeople}
          onNamePerson={onNamePerson}
          onDismissPerson={onDismissPerson}
          onDismissAll={onDismissAll}
        />
      </div>
    </div>
  );
}
