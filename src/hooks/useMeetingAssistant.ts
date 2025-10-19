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

// Audio filtering constants - FIXED: More permissive thresholds
const INITIAL_VOLUME_THRESHOLD = 0.005; // Lower initial threshold (was 0.02)
const SILENCE_DURATION_MS = 2000; // 2 seconds (was 3)
const DOMINANT_SPEAKER_WINDOW = 3000; // 3 seconds to establish dominant speaker
const BACKGROUND_REJECTION_FACTOR = 0.3; // Reject only very quiet background (was 0.5)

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
  
  // Adaptive audio filtering state
  const volumeThresholdRef = useRef<number>(INITIAL_VOLUME_THRESHOLD);
  const lastAudioTimeRef = useRef<number>(Date.now());
  const dominantVolumeRef = useRef<number>(0);
  const dominantSpeakerStartRef = useRef<number>(0);
  const audioDebugCountRef = useRef<number>(0); // For debugging

  const insightsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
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
      const result = JSON.parse(response.text ?? '{}');
      setInsights(result as Insight);
    } catch (e) {
      console.error('Error getting insights:', e);
    }
  }, [ai.models]);

  const getParticipantNotes = useCallback(async (text: string) => {
    if (text.trim().length < 50) return;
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

    if (insightsIntervalRef.current) clearInterval(insightsIntervalRef.current);
    if (notesIntervalRef.current) clearInterval(notesIntervalRef.current);
    insightsIntervalRef.current = null;
    notesIntervalRef.current = null;
    
    // Reset adaptive audio filtering state
    volumeThresholdRef.current = INITIAL_VOLUME_THRESHOLD;
    lastAudioTimeRef.current = Date.now();
    dominantVolumeRef.current = 0;
    dominantSpeakerStartRef.current = 0;
    audioDebugCountRef.current = 0;
  }, []);

  const startListening = useCallback(async () => {
    stopListening();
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
          responseModalities: [Modality.AUDIO],
        },
        callbacks: {
          onopen: () => {
            setIsListening(true);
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
              
              const now = Date.now();
              const timeSinceLastAudio = now - lastAudioTimeRef.current;
              
              // FIXED: Simplified logic - just use a basic threshold
              // Remove overly complex filtering that was blocking all audio
              const isAudioPresent = rms > volumeThresholdRef.current;
              
              // Debug logging (every 100 chunks to avoid spam)
              if (audioDebugCountRef.current % 100 === 0) {
                console.log(`[Audio] RMS: ${rms.toFixed(4)}, Threshold: ${volumeThresholdRef.current.toFixed(4)}, Sending: ${isAudioPresent}`);
              }
              audioDebugCountRef.current++;
              
              // Update last audio time if we detect sound
              if (isAudioPresent) {
                lastAudioTimeRef.current = now;
                
                // Track dominant volume for reference (but don't use for filtering yet)
                if (dominantSpeakerStartRef.current === 0) {
                  dominantSpeakerStartRef.current = now;
                  dominantVolumeRef.current = rms;
                } else if (now - dominantSpeakerStartRef.current < DOMINANT_SPEAKER_WINDOW) {
                  dominantVolumeRef.current = Math.max(dominantVolumeRef.current, rms);
                }
              }
              
              // FIXED: Only apply background filtering if we have a strong dominant speaker
              // AND the current audio is significantly quieter
              let shouldSendAudio = isAudioPresent;
              
              if (dominantVolumeRef.current > 0.02) { // Only filter if dominant speaker is loud
                const timeSinceDominant = now - dominantSpeakerStartRef.current;
                if (timeSinceDominant > DOMINANT_SPEAKER_WINDOW && timeSinceDominant < 10000) {
                  const minAcceptableVolume = dominantVolumeRef.current * BACKGROUND_REJECTION_FACTOR;
                  if (rms < minAcceptableVolume && rms < 0.01) { // Must be both quiet AND below threshold
                    shouldSendAudio = false;
                  }
                }
              }
              
              // Reset dominant speaker after long silence
              if (timeSinceLastAudio > SILENCE_DURATION_MS) {
                dominantVolumeRef.current = 0;
                dominantSpeakerStartRef.current = 0;
              }
              
              // Send audio if it passes filtering
              if (shouldSendAudio) {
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
            // Triggered by stopListening or server
          },
        },
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error('Failed to start listening:', err);
      setError('Could not access the microphone. Please check your browser permissions.');
      setStatus('error');
    }
  }, [stopListening, ai.live]);

  useEffect(() => {
    if (isListening) {
      insightsIntervalRef.current = setInterval(() => {
        const history = transcriptHistory.join(' ');
        void getInsights(history.slice(-1000));
      }, INSIGHTS_INTERVAL);

      notesIntervalRef.current = setInterval(() => {
        const history = transcriptHistory.join(' ');
        void getParticipantNotes(history);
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