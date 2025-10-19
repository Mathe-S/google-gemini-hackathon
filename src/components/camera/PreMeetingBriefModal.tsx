"use client";

import { useState, useEffect } from "react";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Mic, MicOff, X, Loader2, Sparkles } from "lucide-react";

interface PreMeetingBriefModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (briefData: PreMeetingBriefData) => void;
  isRecording: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  liveTranscript: string;
  recordingStatus: string;
  onParseTranscript?: (transcript: string) => Promise<ParsedBriefData>;
}

export interface PreMeetingBriefData {
  objectives: string;
  participants: string[];
  additionalContext: string;
  transcribedInput: string;
}

export interface ParsedBriefData {
  objectives: string;
  participants: string[];
  context: string;
}

export function PreMeetingBriefModal({
  isOpen,
  onClose,
  onComplete,
  isRecording,
  onStartRecording,
  onStopRecording,
  liveTranscript,
  recordingStatus,
  onParseTranscript,
}: PreMeetingBriefModalProps) {
  const [participants, setParticipants] = useState<string>("");
  const [objectives, setObjectives] = useState<string>("");
  const [additionalContext, setAdditionalContext] = useState<string>("");
  const [isParsing, setIsParsing] = useState(false);
  const [hasAutoParsed, setHasAutoParsed] = useState(false);
  const [isMeetingLoading, setIsMeetingLoading] = useState(false);

  // Auto-parse transcript when recording stops
  useEffect(() => {
    const autoParse = async () => {
      if (
        !isRecording &&
        liveTranscript.trim().length > 20 &&
        !hasAutoParsed &&
        onParseTranscript
      ) {
        setIsParsing(true);
        try {
          const parsed = await onParseTranscript(liveTranscript);
          // Auto-fill fields with parsed data
          setObjectives(parsed.objectives || liveTranscript);
          setParticipants(parsed.participants.join(", "));
          setAdditionalContext(parsed.context);
          setHasAutoParsed(true);
        } catch (error) {
          console.error("Failed to parse transcript:", error);
          // Fallback: just use the raw transcript
          setObjectives(liveTranscript);
        } finally {
          setIsParsing(false);
        }
      }
    };
    void autoParse();
  }, [isRecording, liveTranscript, hasAutoParsed, onParseTranscript]);

  if (!isOpen) return null;

  const handleComplete = () => {
    setIsMeetingLoading(true);
    const briefData: PreMeetingBriefData = {
      objectives: objectives || liveTranscript,
      participants: participants
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean),
      additionalContext,
      transcribedInput: liveTranscript,
    };
    onComplete(briefData);
  };

  const canProceed =
    liveTranscript.trim().length > 0 ||
    objectives.trim().length > 0 ||
    additionalContext.trim().length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <Card className="relative w-full max-w-2xl p-8 shadow-2xl">
        {/* Skip button - top right corner */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 flex items-center gap-1 rounded-md px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-700"
        >
          Skip
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900">
            Pre-Meeting Brief
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Speak naturally about your meeting - AI will extract objectives,
            participants, and context
          </p>
        </div>

        {/* Parsing Indicator */}
        {isParsing && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
            <Sparkles className="h-4 w-4 animate-pulse" />
            AI is analyzing your input and auto-filling fields...
          </div>
        )}

        {/* Voice Recording Section */}
        <div className="mb-6">
          <label className="mb-2 block text-sm font-medium text-gray-700">
            🎤 Record Your Meeting Brief
          </label>
          <div className="rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm text-gray-600">
                {isRecording ? "🔴 Recording..." : "Click to start recording"}
              </span>
              <Button
                onClick={isRecording ? onStopRecording : onStartRecording}
                variant={isRecording ? "destructive" : "default"}
                size="sm"
              >
                {isRecording ? (
                  <>
                    <MicOff className="mr-2 h-4 w-4" />
                    Stop Recording
                  </>
                ) : (
                  <>
                    <Mic className="mr-2 h-4 w-4" />
                    Start Recording
                  </>
                )}
              </Button>
            </div>

            {/* Status indicator */}
            {recordingStatus !== "idle" && (
              <div className="mb-2 flex items-center gap-2 text-xs text-gray-500">
                {recordingStatus === "connecting" && (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Connecting to Gemini...
                  </>
                )}
                {recordingStatus === "listening" && (
                  <>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-500"></span>
                    Listening...
                  </>
                )}
              </div>
            )}

            {/* Live transcript display */}
            <div className="min-h-[100px] rounded-md bg-white p-3 text-sm">
              {liveTranscript || (
                <span className="text-gray-400">
                  Speak naturally about your meeting...
                  <br />
                  <br />
                  Example: "I'm meeting with Sarah Johnson to discuss the Q4
                  budget. I need to ask about her team size and make sure we
                  cover the timeline for the holiday campaign."
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Auto-filled Fields (editable) */}
        {hasAutoParsed && (
          <div className="mb-4 rounded-lg bg-green-50 p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-green-800">
              <Sparkles className="h-4 w-4" />
              AI extracted the following (you can edit):
            </div>
          </div>
        )}

        {/* Objectives Input - Auto-filled from transcript */}
        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-gray-700">
            🎯 Meeting Objectives{" "}
            {hasAutoParsed && (
              <span className="text-xs text-green-600">(auto-filled)</span>
            )}
          </label>
          <textarea
            placeholder="What do you want to accomplish in this meeting?"
            value={objectives}
            onChange={(e) => setObjectives(e.target.value)}
            className="min-h-[80px] w-full rounded-md border border-gray-300 p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
          />
        </div>

        {/* Participants Input - Auto-filled from transcript */}
        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-gray-700">
            👥 Participants{" "}
            {hasAutoParsed && (
              <span className="text-xs text-green-600">(auto-filled)</span>
            )}
          </label>
          <Input
            type="text"
            placeholder="e.g., John Smith, Sarah Johnson (comma-separated)"
            value={participants}
            onChange={(e) => setParticipants(e.target.value)}
            className="w-full"
          />
          <p className="mt-1 text-xs text-gray-500">
            AI will fetch context about these people from your notes
          </p>
        </div>

        {/* Additional Context - Auto-filled from transcript */}
        <div className="mb-6">
          <label className="mb-2 block text-sm font-medium text-gray-700">
            📝 Additional Context{" "}
            {hasAutoParsed && (
              <span className="text-xs text-green-600">(auto-filled)</span>
            )}
          </label>
          <textarea
            placeholder="Any other relevant information..."
            value={additionalContext}
            onChange={(e) => setAdditionalContext(e.target.value)}
            className="min-h-[60px] w-full rounded-md border border-gray-300 p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <Button onClick={onClose} variant="outline" className="flex-1">
            Skip Brief
          </Button>
          <Button
            onClick={handleComplete}
            disabled={!canProceed}
            className="flex-1 bg-blue-600 text-white hover:cursor-pointer hover:bg-blue-700"
          >
            {isMeetingLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Start Meeting →"
            )}
          </Button>
        </div>

        {/* Help text */}
        <p className="mt-4 text-center text-xs text-gray-500">
          💡 The AI will use this information to provide contextual insights
          during your call
        </p>
      </Card>
    </div>
  );
}
