"use client";

import React from 'react';
import { Controls } from '~/components/meet/Controls';
import { LiveTranscript } from '~/components/meet/LiveTranscript';
import { InsightsPanel } from '~/components/meet/InsightsPanel';
import { ParticipantsPanel } from '~/components/meet/ParticipantsPanel';
import { useMeetingAssistant } from '~/hooks/useMeetingAssistant';
import { LogoIcon } from '~/components/meet/IconComponents';
import { AgentRecommender } from '~/components/AgentRecommender';

export default function MeetPage() {
  const {
    isListening,
    status,
    error,
    liveTranscript,
    transcriptHistory,
    insights,
    participantNotes,
    startListening,
    stopListening,
  } = useMeetingAssistant();

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 font-sans flex flex-col">
      <header className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-800/50 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <LogoIcon />
          <h1 className="text-2xl font-bold text-white">Meeting Assistant</h1>
        </div>
        <Controls
          isListening={isListening}
          startListening={startListening}
          stopListening={stopListening}
        />
      </header>

      <main className="flex-grow flex flex-col md:flex-row p-4 gap-4 overflow-hidden">
        <div className="flex-grow md:w-1/2 flex flex-col gap-4 overflow-y-auto">
          <div className="bg-gray-800 rounded-lg p-4 flex-grow flex flex-col">
            <h2 className="text-xl font-semibold mb-3 text-cyan-400">Live Transcript</h2>
            {error && <div className="bg-red-900/50 text-red-300 p-3 rounded-md mb-4">{error}</div>}
            <LiveTranscript
              history={transcriptHistory}
              live={liveTranscript}
              status={status}
            />
          </div>
        </div>

        <aside className="w-full md:w-1/2 flex flex-col gap-4 overflow-y-auto">
          <InsightsPanel insights={insights} />
          <ParticipantsPanel notes={participantNotes} />
        </aside>
      </main>

      {/* Agent Recommender - appears as floating panel when agents are found */}
      <AgentRecommender 
        transcript={transcriptHistory.join(' ') + ' ' + liveTranscript}
      />
    </div>
  );
}
