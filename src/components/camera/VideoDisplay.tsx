import { Button } from "~/components/ui/button";
import { type RefObject } from "react";

interface VideoDisplayProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  isCameraActive: boolean;
  isCameraStarting: boolean;
  isModelsLoading: boolean;
  isDetecting: boolean;
  showOverlay: boolean;
  recognitionEnabled: boolean;
  onToggleRecognition: () => void;
  label: string;
  error?: string | null;
}

export function VideoDisplay({
  videoRef,
  canvasRef,
  isCameraActive,
  isCameraStarting,
  isModelsLoading,
  isDetecting,
  showOverlay,
  recognitionEnabled,
  onToggleRecognition,
  label,
  error,
}: VideoDisplayProps) {
  const handleVideoClick = () => {
    // Allow manual play if autoplay was blocked
    if (videoRef.current && videoRef.current.paused) {
      videoRef.current.play().catch((err) => {
        console.error("Error playing video:", err);
      });
    }
  };

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gray-900">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={label === "You"}
        className="h-full w-full cursor-pointer object-cover"
        onClick={handleVideoClick}
        title={
          label === "Remote"
            ? "Click to play if video doesn't start"
            : undefined
        }
      />
      {showOverlay && recognitionEnabled && (
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute top-0 left-0 h-full w-full"
        />
      )}
      {!isCameraActive && !error && (isCameraStarting || isModelsLoading) && (
        <div className="absolute inset-0 flex items-center justify-center text-white">
          <p>{isModelsLoading ? "Loading models..." : "Loading camera..."}</p>
        </div>
      )}
      <div className="absolute bottom-2 left-2 flex items-center gap-2">
        <span className="rounded-md bg-black/50 px-2 py-1 text-xs text-white">
          {label}
        </span>
        {recognitionEnabled && isDetecting && (
          <span className="rounded-md bg-green-500/70 px-2 py-1 text-xs text-white">
            🔍 Recognizing
          </span>
        )}
      </div>
      {/* Recognition Toggle */}
      <div className="absolute top-2 right-2">
        <Button
          size="sm"
          variant={recognitionEnabled ? "default" : "outline"}
          onClick={onToggleRecognition}
          className="bg-black/50 backdrop-blur-sm"
        >
          {recognitionEnabled ? "🔍 On" : "🔍 Off"}
        </Button>
      </div>
    </div>
  );
}
