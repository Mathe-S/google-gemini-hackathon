import { useState, useCallback, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import type { LiveServerMessage } from '@google/genai';
import type { PreMeetingBriefData } from '~/components/camera/PreMeetingBriefModal';

// Audio utility functions (same as useMeetingAssistant)
const encode = (bytes: Uint8Array): string => {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
};

const createBlob = (data: Float32Array): { data: string, mimeType: string } => {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    const val = data[i];
    int16[i] = (val ?? 0) * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
};

const VOLUME_THRESHOLD = 0.005;

export interface ParsedBriefData {
  objectives: string[];
  reminders: string[];
  participants: string[];
  context: string;
}

export const usePreMeetingBrief = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'listening' | 'stopped'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [briefData, setBriefData] = useState<PreMeetingBriefData | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY! });

  const stopRecording = useCallback(() => {
    setIsRecording(false);
    setStatus('stopped');

    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }

    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }
    if (mediaStreamSourceRef.current) {
      mediaStreamSourceRef.current.disconnect();
      mediaStreamSourceRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
  }, []);

  const startRecording = useCallback(async () => {
    stopRecording();
    setError(null);
    setLiveTranscript('');
    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          inputAudioTranscription: {},
          responseModalities: [Modality.AUDIO],
        },
        callbacks: {
          onopen: () => {
            setIsRecording(true);
            setStatus('listening');

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            mediaStreamSourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
            scriptProcessorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);

            scriptProcessorRef.current.onaudioprocess = (event) => {
              const inputData = event.inputBuffer.getChannelData(0);
              
              // Calculate RMS volume
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) {
                sum += (inputData[i] ?? 0) * (inputData[i] ?? 0);
              }
              const rms = Math.sqrt(sum / inputData.length);
              
              // Simple threshold-based filtering
              if (rms > VOLUME_THRESHOLD) {
                const pcmBlob = createBlob(inputData);
                void sessionPromise.then(session => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
              }
            };

            mediaStreamSourceRef.current.connect(scriptProcessorRef.current);
            scriptProcessorRef.current.connect(audioContextRef.current.destination);
          },
          onmessage: (message: LiveServerMessage) => {
            if (message.serverContent?.inputTranscription) {
              setLiveTranscript(prev => prev + (message.serverContent?.inputTranscription?.text ?? ''));
            }
          },
          onerror: (e) => {
            console.error('Pre-meeting brief session error:', e);
            setError('An error occurred with the connection. Please try again.');
            stopRecording();
          },
          onclose: () => {
            // Triggered by stopRecording or server
          },
        },
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error('Failed to start pre-meeting brief recording:', err);
      setError('Could not access the microphone. Please check your browser permissions.');
      setStatus('idle');
    }
  }, [stopRecording, ai.live]);

  // Parse raw transcript to extract objectives, participants, and context
  const parseTranscriptForAutoFill = useCallback(async (transcript: string): Promise<{
    objectives: string;
    participants: string[];
    context: string;
  }> => {
    try {
      const prompt = `Analyze this meeting brief transcript and extract structured information:

Transcript: "${transcript}"

Extract:
1. objectives: A concise summary of what the user wants to accomplish (single string)
2. participants: Array of people's names mentioned (extract full names if possible)
3. context: Any additional relevant context or background information (single string)

Return as JSON with fields: objectives (string), participants (array of strings), context (string)

Example input: "I'm meeting with Sarah Johnson and John Smith to discuss the Q4 budget. I need to ask about their team size and make sure we cover the timeline for the holiday campaign."

Example output:
{
  "objectives": "Discuss Q4 budget, ask about team size, cover timeline for holiday campaign",
  "participants": ["Sarah Johnson", "John Smith"],
  "context": "Q4 budget planning meeting"
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const parsed = JSON.parse(response.text ?? '{}') as {
        objectives: string;
        participants: string[];
        context: string;
      };
      return parsed;
    } catch (e) {
      console.error('Error parsing transcript for auto-fill:', e);
      // Fallback to basic parsing
      return {
        objectives: transcript,
        participants: [],
        context: '',
      };
    }
  }, [ai.models]);

  const parseBriefWithAI = useCallback(async (briefData: PreMeetingBriefData): Promise<ParsedBriefData> => {
    try {
      const prompt = `Analyze the following pre-meeting brief and extract structured information:

Spoken Objectives: "${briefData.transcribedInput}"
Participants: ${briefData.participants.join(', ')}
Additional Context: "${briefData.additionalContext}"

Extract:
1. Main objectives (what the user wants to accomplish)
2. Reminders (specific topics they want to remember to discuss)
3. Participant names (clean list)
4. Overall context summary

Return as JSON with fields: objectives (array), reminders (array), participants (array), context (string)`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const parsed = JSON.parse(response.text ?? '{}') as ParsedBriefData;
      return parsed;
    } catch (e) {
      console.error('Error parsing brief with AI:', e);
      // Fallback to basic parsing
      return {
        objectives: [briefData.objectives],
        reminders: [],
        participants: briefData.participants,
        context: briefData.additionalContext,
      };
    }
  }, [ai.models]);

  const saveBrief = useCallback((data: PreMeetingBriefData) => {
    setBriefData(data);
  }, []);

  const clearBrief = useCallback(() => {
    setBriefData(null);
    setLiveTranscript('');
  }, []);

  return {
    isRecording,
    status,
    error,
    liveTranscript,
    briefData,
    startRecording,
    stopRecording,
    parseTranscriptForAutoFill,
    parseBriefWithAI,
    saveBrief,
    clearBrief,
  };
};
