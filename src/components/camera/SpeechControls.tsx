import { Button } from "~/components/ui/button";
import { LiveTranscript } from "~/components/camera/LiveTranscript";
import type { MeetingStatus } from "~/types/meeting";

interface SpeechControlsProps {
  isListening: boolean;
  isCameraActive: boolean;
  speechStatus: MeetingStatus;
  speechError: string | null;
  liveTranscript: string;
  transcriptHistory: string[];
  onStartListening: () => void;
  onStopListening: () => void;
  showTranscript?: boolean;
  onToggleTranscript?: () => void;
}

export function SpeechControls({
  isListening,
  isCameraActive,
  speechStatus,
  speechError,
  liveTranscript,
  transcriptHistory,
  onStartListening,
  onStopListening,
  showTranscript = true,
  onToggleTranscript,
}: SpeechControlsProps) {
  if (!isCameraActive) return null;

  return (
    <>
      {/* Speech Recognition Controls */}
      <div className="flex gap-4">
        {!isListening ? (
          <Button
            onClick={onStartListening}
            className="flex-1 bg-emerald-600 hover:bg-emerald-700"
          >
            🎤 Start Listening
          </Button>
        ) : (
          <Button
            onClick={onStopListening}
            variant="destructive"
            className="flex-1"
          >
            ⏹️ Stop Listening
          </Button>
        )}
        {onToggleTranscript && (
          <Button
            onClick={onToggleTranscript}
            variant="outline"
            className="border-cyan-500 text-cyan-400 hover:bg-cyan-500/10"
          >
            {showTranscript ? "📝 Hide Transcript" : "📝 Show Transcript"}
          </Button>
        )}
      </div>

      {/* Speech Error Display */}
      {speechError && (
        <div className="text- red-800 rounded-lg bg-red-100 p-3 text-sm dark:bg-red-900 dark:text-red-200">
          {speechError}
        </div>
      )}

      {/* Transcript Display */}
      {showTranscript && (
        <div className="flex max-h-[400px] min-h-[200px] flex-col rounded-lg bg-gray-800 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-cyan-400">
              Live Transcript
            </h3>
            {isListening && (
              <span className="animate-pulse text-xs text-emerald-400">
                ● Recording
              </span>
            )}
          </div>
          <LiveTranscript
            history={transcriptHistory}
            live={liveTranscript}
            status={speechStatus}
          />
        </div>
      )}
    </>
  );
}
