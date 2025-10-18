import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, Modality, Type } from '@google/genai';
import type { LiveServerMessage } from '@google/genai';
import type { Insight, ParticipantNote, MeetingStatus } from '~/types/meeting';

// Audio utility functions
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

const INSIGHTS_INTERVAL = 10000; // 10 seconds
const NOTES_INTERVAL = 30000; // 30 seconds

export const useMeetingAssistant = () => {
  const [isListening, setIsListening] = useState(false);
  const [status, setStatus] = useState<MeetingStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const [liveTranscript, setLiveTranscript] = useState('');
  const [transcriptHistory, setTranscriptHistory] = useState<string[]>([]);
  const [insights, setInsights] = useState<Insight | null>(null);
  const [participantNotes, setParticipantNotes] = useState<ParticipantNote[] | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  // FIX: In a browser environment, setInterval returns a number, not NodeJS.Timeout.
  // Using ReturnType<typeof setInterval> is a more portable and correct type.
  const insightsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // FIX: In a browser environment, setInterval returns a number, not NodeJS.Timeout.
  // Using ReturnType<typeof setInterval> is a more portable and correct type.
  const notesIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY! });

  const getInsights = useCallback(async (text: string) => {
    if (!text.trim()) return;
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Analyze the following meeting transcript snippet for overall sentiment, detected emotions, and participant attention level. Provide your analysis in a structured JSON format. Transcript: "${text}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sentiment: { type: Type.STRING, enum: ['Positive', 'Neutral', 'Negative', 'Mixed'] },
              emotions: { type: Type.ARRAY, items: { type: Type.STRING } },
              attention: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
            },
          },
        },
      });
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const result = JSON.parse(response.text ?? '{}');
      setInsights(result as Insight);
    } catch (e) {
      console.error('Error getting insights:', e);
    }
  }, [ai.models]);

  const getParticipantNotes = useCallback(async (text: string) => {
    if (text.trim().length < 50) return; // Don't analyze very short transcripts
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Based on the following meeting transcript, identify the speakers (e.g., "Speaker 1", "Speaker 2"), summarize their key points, and suggest contextually relevant follow-up questions to ask. Provide the output as a JSON array. Transcript: "${text}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                participant: { type: Type.STRING },
                summary: { type: Type.STRING },
                suggestedQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
        },
      });
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const result = JSON.parse(response.text ?? '[]');
      setParticipantNotes(result as ParticipantNote[]);
    } catch (e) {
      console.error('Error getting participant notes:', e);
    }
  }, [ai.models]);


  const stopListening = useCallback(() => {
    setIsListening(false);
    setStatus('stopped');

    if (sessionRef.current) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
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
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    if (insightsIntervalRef.current) clearInterval(insightsIntervalRef.current);
    if (notesIntervalRef.current) clearInterval(notesIntervalRef.current);
    insightsIntervalRef.current = null;
    notesIntervalRef.current = null;

  }, []);

  const startListening = useCallback(async () => {
    stopListening(); // Ensure everything is clean before starting
    setError(null);
    setLiveTranscript('');
    setTranscriptHistory([]);
    setInsights(null);
    setParticipantNotes(null);
    setStatus('requesting_mic');

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

        setStatus('connecting');
        const sessionPromise = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            config: {
                inputAudioTranscription: {},
                // FIX: The Gemini Live API requires specifying responseModalities, which must be [Modality.AUDIO].
                responseModalities: [Modality.AUDIO],
            },
            callbacks: {
                onopen: () => {
                    setIsListening(true);
                    setStatus('listening');

                    // FIX: 'webkitAudioContext' is a prefixed version for older browsers and not in standard TS DOM types.
                    // Cast to 'any' to allow for this cross-browser fallback.
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access
                    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                    mediaStreamSourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
                    scriptProcessorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);

                    scriptProcessorRef.current.onaudioprocess = (event) => {
                        const inputData = event.inputBuffer.getChannelData(0);
                        const pcmBlob = createBlob(inputData);
                        // eslint-disable-next-line @typescript-eslint/no-floating-promises
                        sessionPromise.then(session => {
                            // FIX: Per Gemini API guidelines, do not add extra conditional checks here.
                            // The session cleanup in stopListening is sufficient.
                            session.sendRealtimeInput({ media: pcmBlob });
                        });
                    };

                    mediaStreamSourceRef.current.connect(scriptProcessorRef.current);
                    scriptProcessorRef.current.connect(audioContextRef.current.destination);
                },
                onmessage: (message: LiveServerMessage) => {
                    if (message.serverContent?.inputTranscription) {
                        setLiveTranscript(prev => prev + (message.serverContent?.inputTranscription?.text ?? ''));
                    }
                    // FIX: Avoid stale closures by using functional state updates.
                    // This correctly captures the complete live transcript for the history
                    // and then resets it, without needing `liveTranscript` in the useCallback dependency array.
                    if (message.serverContent?.turnComplete) {
                        setLiveTranscript(currentTranscript => {
                            if (currentTranscript.trim()) {
                                setTranscriptHistory(prev => [...prev, currentTranscript]);
                            }
                            return '';
                        });
                    }
                },
                onerror: (e) => {
                    console.error('Session error:', e);
                    setError('An error occurred with the connection. Please try again.');
                    stopListening();
                },
                onclose: () => {
                    // This can be triggered by stopListening() or by the server.
                    // We don't change state here to avoid race conditions with manual stops.
                },
            },
        });

        sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error('Failed to start listening:', err);
      setError('Could not access the microphone. Please check your browser permissions.');
      setStatus('error');
    }
  // FIX: Removed `isListening` and `liveTranscript` from dependencies to prevent
  // unnecessary re-creation of this function, which would cause connection issues.
  // The logic has been updated to no longer require them.
  }, [stopListening, ai.live]);

  useEffect(() => {
    if (isListening) {
        insightsIntervalRef.current = setInterval(() => {
            const history = transcriptHistory.join(' ');
            // eslint-disable-next-line @typescript-eslint/no-floating-promises
            getInsights(history.slice(-1000)); // Analyze last 1000 chars
        }, INSIGHTS_INTERVAL);

        notesIntervalRef.current = setInterval(() => {
            const history = transcriptHistory.join(' ');
            // eslint-disable-next-line @typescript-eslint/no-floating-promises
            getParticipantNotes(history);
        }, NOTES_INTERVAL);
    } else {
        if (insightsIntervalRef.current) clearInterval(insightsIntervalRef.current);
        if (notesIntervalRef.current) clearInterval(notesIntervalRef.current);
    }

    return () => {
        if (insightsIntervalRef.current) clearInterval(insightsIntervalRef.current);
        if (notesIntervalRef.current) clearInterval(notesIntervalRef.current);
    };
  }, [isListening, transcriptHistory, getInsights, getParticipantNotes]);


  return {
    isListening,
    status,
    error,
    liveTranscript,
    transcriptHistory,
    insights,
    participantNotes,
    startListening,
    stopListening,
  };
};
