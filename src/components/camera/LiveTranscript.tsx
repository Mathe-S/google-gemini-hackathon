import React, { useEffect, useRef, useState } from "react";
import type { MeetingStatus } from "~/types/meeting";

interface LiveTranscriptProps {
  history: string[];
  live: string;
  status: MeetingStatus;
}

export const LiveTranscript: React.FC<LiveTranscriptProps> = ({
  history,
  live,
  status,
}) => {
  const endOfTranscriptRef = useRef<HTMLDivElement>(null);
  const [displayedLive, setDisplayedLive] = useState("");

  // Debounce live transcript updates to reduce flickering
  useEffect(() => {
    // Only show live transcript if it's at least 3 characters
    // This prevents single character flickers
    if (live.length >= 3) {
      setDisplayedLive(live);
    } else if (live.length === 0) {
      setDisplayedLive("");
    }
  }, [live]);

  useEffect(() => {
    endOfTranscriptRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, displayedLive]);

  const renderStatusMessage = () => {
    if (history.length > 0 || live) return null;

    switch (status) {
      case "idle":
        return 'Click "Start Analysis" to begin.';
      case "requesting_mic":
        return "Requesting microphone access...";
      case "connecting":
        return "Connecting to analysis service...";
      case "listening":
        return "Listening... Speak into your microphone.";
      case "stopped":
        return "Analysis stopped.";
      case "error":
        return "An error occurred. Please see the message above.";
      default:
        return "Ready to start.";
    }
  };

  return (
    <div className="flex-grow overflow-y-auto pr-2 text-lg text-gray-300">
      {history.map((text, index) => (
        <p key={index} className="mb-4 opacity-80">
          {text}
        </p>
      ))}
      {displayedLive && (
        <p className="text-cyan-300">
          {displayedLive}
          <span className="animate-pulse">|</span>
        </p>
      )}
      <div className="mt-4 text-center text-gray-500 italic">
        {renderStatusMessage()}
      </div>
      <div ref={endOfTranscriptRef} />
    </div>
  );
};
