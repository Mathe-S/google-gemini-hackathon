
import React from 'react';
import { PlayIcon, StopIcon } from './IconComponents';

interface ControlsProps {
  isListening: boolean;
  startListening: () => void;
  stopListening: () => void;
}

export const Controls: React.FC<ControlsProps> = ({ isListening, startListening, stopListening }) => {
  return (
    <div>
      {isListening ? (
        <button
          onClick={stopListening}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-red-500 transition-colors"
        >
          <StopIcon />
          Stop Analysis
        </button>
      ) : (
        <button
          onClick={startListening}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-green-500 transition-colors"
        >
          <PlayIcon />
          Start Analysis
        </button>
      )}
    </div>
  );
};
