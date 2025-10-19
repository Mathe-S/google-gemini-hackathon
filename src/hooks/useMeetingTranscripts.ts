/**
 * Hook to manage meeting transcripts and sync
 * Handles local transcripts, live transcripts, and remote sync
 */

import { useEffect, useRef } from "react";
import type { TranscriptMessage } from "~/components/camera/TranscriptPanel";
import { useTranscriptSync } from "./useTranscriptSync";
import type Peer from "peerjs";

interface UseMeetingTranscriptsOptions {
  // Peer connection info
  myPeerId: string;
  remotePeerId: string;
  isInCall: boolean;
  peer: Peer | null;

  // Transcript data
  transcriptHistory: string[];
  liveTranscript: string;

  // State setters
  addTranscriptMessage: (message: TranscriptMessage) => void;
  updateLiveTranscript: (userId: string, text: string) => void;

  // Refs
  processedTranscriptIds: React.MutableRefObject<Set<string>>;
  lastTranscriptLength: React.MutableRefObject<number>;
}

export function useMeetingTranscripts({
  myPeerId,
  remotePeerId,
  isInCall,
  peer,
  transcriptHistory,
  liveTranscript,
  addTranscriptMessage,
  updateLiveTranscript,
  processedTranscriptIds,
  lastTranscriptLength,
}: UseMeetingTranscriptsOptions) {
  // Full transcript for analysis
  const fullTranscript = transcriptHistory.join(" ") + " " + liveTranscript;

  // Transcript sync with PeerJS data channel
  const transcriptSync = useTranscriptSync({
    myPeerId,
    remotePeerId,
    isInCall,
    peer,
    onReceiveTranscript: addTranscriptMessage, // Now stable from useMeetingState
  });

  // Sync local transcript to panel and remote peer (FIXED: Deduplication)
  useEffect(() => {
    // Only process when new transcripts are added
    if (transcriptHistory.length > lastTranscriptLength.current) {
      const newTranscripts = transcriptHistory.slice(lastTranscriptLength.current);
      lastTranscriptLength.current = transcriptHistory.length;
      
      newTranscripts.forEach((text) => {
        // Create unique ID for deduplication
        const messageId = `${myPeerId}_${Date.now()}_${text.substring(0, 20)}`;
        
        // Skip if already processed
        if (processedTranscriptIds.current.has(messageId)) {
          return;
        }
        processedTranscriptIds.current.add(messageId);
        
        const message: TranscriptMessage = {
          userId: myPeerId,
          text,
          timestamp: Date.now(),
          isLocal: true,
          isFinal: true,
        };
        addTranscriptMessage(message);
        
        // Send to remote peer if in call
        if (isInCall) {
          transcriptSync.sendTranscript(text, true);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcriptHistory, myPeerId, isInCall]); // Other deps are stable refs

  // Update live transcript (non-final) - Update existing message instead of adding new ones
  useEffect(() => {
    if (liveTranscript && liveTranscript.trim().length > 0) {
      // Update live transcript in panel (this will update existing or add new)
      updateLiveTranscript(myPeerId, liveTranscript);
      
      // Send to remote peer if in call
      if (isInCall) {
        transcriptSync.sendTranscript(liveTranscript, false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveTranscript, myPeerId, isInCall]); // transcriptSync and updateLiveTranscript are stable

  return {
    fullTranscript,
    transcriptSync,
  };
}
