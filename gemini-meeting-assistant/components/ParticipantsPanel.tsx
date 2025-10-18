
import React from 'react';
import type { ParticipantNote } from '../types';
import { UserGroupIcon, ChatBubbleLeftRightIcon } from './IconComponents';

interface ParticipantsPanelProps {
  notes: ParticipantNote[] | null;
}

export const ParticipantsPanel: React.FC<ParticipantsPanelProps> = ({ notes }) => {
  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <h3 className="text-xl font-semibold mb-4 text-cyan-400">Participant Notes & Suggestions</h3>
      {notes ? (
        <div className="space-y-6">
          {notes.map((note, index) => (
            <div key={index} className="bg-gray-900/50 p-4 rounded-lg">
              <div className="flex items-center gap-3 mb-3">
                <UserGroupIcon />
                <h4 className="text-lg font-bold text-white">{note.participant}</h4>
              </div>
              <p className="text-gray-300 mb-4">{note.summary}</p>
              
              {note.suggestedQuestions.length > 0 && (
                <div>
                    <h5 className="font-semibold text-gray-400 flex items-center gap-2 mb-2">
                        <ChatBubbleLeftRightIcon />
                        Suggested Questions
                    </h5>
                    <ul className="list-none space-y-2">
                        {note.suggestedQuestions.map((q, i) => (
                            <li key={i} className="bg-gray-700/50 p-3 rounded-md text-cyan-200 text-sm">
                                {q}
                            </li>
                        ))}
                    </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8 text-gray-500">
          <p>Generating participant notes...</p>
          <p className="text-sm">(This may take a minute after the conversation starts)</p>
        </div>
      )}
    </div>
  );
};
