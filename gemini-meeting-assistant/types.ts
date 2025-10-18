
export interface Insight {
  sentiment: 'Positive' | 'Neutral' | 'Negative' | 'Mixed';
  emotions: string[];
  attention: 'High' | 'Medium' | 'Low';
}

export interface ParticipantNote {
  participant: string;
  summary: string;
  suggestedQuestions: string[];
}

export type MeetingStatus = 'idle' | 'requesting_mic' | 'connecting' | 'listening' | 'analyzing' | 'stopped' | 'error';
