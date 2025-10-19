/**
 * Centralized meeting state management hook
 * Manages all meeting-related state in one place
 */

import { useState, useRef, useCallback } from "react";
import type { TranscriptMessage } from "~/components/camera/TranscriptPanel";

export interface ParsedBrief {
  objectives: string[];
  reminders: string[];
  participants: string[];
  context: string;
}

export function useMeetingState() {
  // Panel states
  const [isTranscriptMinimized, setIsTranscriptMinimized] = useState(false);
  const [isAgentsMinimized, setIsAgentsMinimized] = useState(false);
  const [isNewPeopleMinimized, setIsNewPeopleMinimized] = useState(false);
  const [isRecognizedPeopleMinimized, setIsRecognizedPeopleMinimized] = useState(false);
  const [isRemindersMinimized, setIsRemindersMinimized] = useState(false);
  const [isActionItemsMinimized, setIsActionItemsMinimized] = useState(false);

  // Pre-meeting brief state
  const [showPreMeetingBrief, setShowPreMeetingBrief] = useState(true);
  const [briefDismissed, setBriefDismissed] = useState(false);
  const [parsedBrief, setParsedBrief] = useState<ParsedBrief | null>(null);
  const [completedItems, setCompletedItems] = useState<Set<number>>(new Set());

  // Transcript state
  const [transcriptMessages, setTranscriptMessages] = useState<TranscriptMessage[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [callStartTime, setCallStartTime] = useState<number | null>(null);
  const [meetingId, setMeetingId] = useState<string>("");
  
  // Refs for deduplication and tracking
  const processedTranscriptIds = useRef(new Set<string>());
  const lastTranscriptLength = useRef(0);
  const processedPeopleIds = useRef(new Set<string>());
  const [capturingPersonId, setCapturingPersonId] = useState<string | null>(null);

  // Memoized callbacks to prevent infinite loops
  const addTranscriptMessage = useCallback((message: TranscriptMessage) => {
    const messageId = `${message.userId}_${message.timestamp}_${message.text.substring(0, 20)}`;
    if (!processedTranscriptIds.current.has(messageId)) {
      processedTranscriptIds.current.add(messageId);
      setTranscriptMessages((prev) => [...prev, message]);
    }
  }, []);

  // Update live (non-final) transcript message without adding duplicates
  const updateLiveTranscript = useCallback((userId: string, text: string) => {
    setTranscriptMessages((prev) => {
      // Find the last message from this user
      const lastIndex = prev.length - 1;
      if (lastIndex >= 0 && prev[lastIndex]!.userId === userId && prev[lastIndex]!.isLocal && !prev[lastIndex]!.isFinal) {
        // Update existing live message
        const updated = [...prev];
        updated[lastIndex] = {
          ...prev[lastIndex]!,
          text,
          timestamp: Date.now(),
        };
        return updated;
      } else {
        // Add new live message
        return [...prev, {
          userId,
          text,
          timestamp: Date.now(),
          isLocal: true,
          isFinal: false,
        }];
      }
    });
  }, []);

  const markItemComplete = useCallback((index: number) => {
    setCompletedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  }, []);

  const resetMeetingState = useCallback(() => {
    setTranscriptMessages([]);
    setCallStartTime(null);
    setMeetingId("");
    processedTranscriptIds.current.clear();
    lastTranscriptLength.current = 0;
    processedPeopleIds.current.clear();
    setCapturingPersonId(null);
  }, []);

  return {
    // Panel states
    panels: {
      transcript: { isMinimized: isTranscriptMinimized, setIsMinimized: setIsTranscriptMinimized },
      agents: { isMinimized: isAgentsMinimized, setIsMinimized: setIsAgentsMinimized },
      newPeople: { isMinimized: isNewPeopleMinimized, setIsMinimized: setIsNewPeopleMinimized },
      recognizedPeople: { isMinimized: isRecognizedPeopleMinimized, setIsMinimized: setIsRecognizedPeopleMinimized },
      reminders: { isMinimized: isRemindersMinimized, setIsMinimized: setIsRemindersMinimized },
      actionItems: { isMinimized: isActionItemsMinimized, setIsMinimized: setIsActionItemsMinimized },
    },

    // Brief state
    brief: {
      showPreMeetingBrief,
      setShowPreMeetingBrief,
      briefDismissed,
      setBriefDismissed,
      parsedBrief,
      setParsedBrief,
      completedItems,
      markItemComplete,
    },

    // Transcript state
    transcript: {
      messages: transcriptMessages,
      setMessages: setTranscriptMessages,
      addMessage: addTranscriptMessage,
      updateLive: updateLiveTranscript,
      isMuted,
      setIsMuted,
    },

    // Meeting tracking
    meeting: {
      callStartTime,
      setCallStartTime,
      meetingId,
      setMeetingId,
      reset: resetMeetingState,
    },

    // Refs
    refs: {
      processedTranscriptIds,
      lastTranscriptLength,
      processedPeopleIds,
      capturingPersonId,
      setCapturingPersonId,
    },
  };
}
