/**
 * Hook to manage meeting lifecycle (start, end, summarization)
 */

import { useEffect } from "react";
import { useTranscriptSummarization } from "./useTranscriptSummarization";
import { toast } from "sonner";

interface UseMeetingLifecycleOptions {
  isInCall: boolean;
  myPeerId: string;
  remotePeerId: string;
  callStartTime: number | null;
  setCallStartTime: (time: number | null) => void;
  meetingId: string;
  setMeetingId: (id: string) => void;
  fullTranscript: string;
  resetMeetingState: () => void;
  onCallEnd?: () => void; // Callback when call ends (for showing summary modal)
}

export function useMeetingLifecycle({
  isInCall,
  myPeerId,
  remotePeerId,
  callStartTime,
  setCallStartTime,
  meetingId,
  setMeetingId,
  fullTranscript,
  resetMeetingState,
  onCallEnd,
}: UseMeetingLifecycleOptions) {
  const { summarizeTranscript, isSaving } = useTranscriptSummarization();

  // Track call start/end for summarization
  useEffect(() => {
    if (isInCall && !callStartTime) {
      // Call started
      const startTime = Date.now();
      setCallStartTime(startTime);
      const newMeetingId = `meeting_${myPeerId}_${remotePeerId}_${startTime}`;
      setMeetingId(newMeetingId);
      console.log("[Meeting] Call started:", newMeetingId);
    } else if (!isInCall && callStartTime) {
      // Call ended - summarize
      console.log("[Meeting] Call ended, summarizing...");
      handleCallEnd();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInCall, callStartTime]);

  const handleCallEnd = async () => {
    if (!fullTranscript || fullTranscript.trim().length === 0) {
      console.log("[Meeting] No transcript to summarize");
      resetMeetingState();
      return;
    }

    try {
      console.log("[Meeting] Call ended, triggering summary modal...");
      // Trigger the summary modal callback
      onCallEnd?.();
      
      // Also save to database in background
      await summarizeTranscript(fullTranscript, meetingId);
      console.log("[Meeting] Summary saved to database");
    } catch (error) {
      console.error("[Meeting] Error saving summary:", error);
      toast.error("Failed to save meeting summary");
    }
    // Note: Don't reset state here - let the modal handle it when closed
  };

  return {
    isSaving,
  };
}
