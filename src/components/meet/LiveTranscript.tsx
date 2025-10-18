import React, { useEffect, useRef } from 'react';
import type { MeetingStatus } from '~/types/meeting';

interface LiveTranscriptProps {
  history: string[];
  live: string;
  status: MeetingStatus;
}

export const LiveTranscript: React.FC<LiveTranscriptProps> = ({ history, live, status }) => {
  const endOfTranscriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfTranscriptRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history, live]);

  const renderStatusMessage = () => {
    if (history.length > 0 || live) return null;

    switch (status) {
      case 'idle':
        return 'Click "Start Analysis" to begin.';
      case 'requesting_mic':
        return 'Requesting microphone access...';
      case 'connecting':
        return 'Connecting to analysis service...';
      case 'listening':
        return 'Listening... Speak into your microphone.';
      case 'stopped':
        return 'Analysis stopped.';
      case 'error':
        return 'An error occurred. Please see the message above.';
      default:
        return 'Ready to start.';
    }
  };

  return (
    <div className="text-lg text-gray-300 flex-grow overflow-y-auto pr-2">
      {history.map((text, index) => (
        <p key={index} className="mb-4 opacity-80">{text}</p>
      ))}
      {live && <p className="text-cyan-300">{live}<span className="animate-pulse">|</span></p>}
      <div className="text-center text-gray-500 italic mt-4">
        {renderStatusMessage()}
      </div>
      <div ref={endOfTranscriptRef} />
    </div>
  );
};
