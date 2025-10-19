"use client";

import { Button } from "~/components/ui/button";
import { type RefObject, useEffect, useState } from "react";
import type { RecognitionSettings } from "~/lib/settings";

interface VideoDisplayProps {
  localVideoRef: RefObject<HTMLVideoElement | null>;
  localCanvasRef: RefObject<HTMLCanvasElement | null>;
  remoteVideoRef: RefObject<HTMLVideoElement | null>;
  remoteCanvasRef: RefObject<HTMLCanvasElement | null>;
  isInCall: boolean;
  hasRemoteStream: boolean;
  isCameraActive: boolean;
  isCameraStarting: boolean;
  isModelsLoading: boolean;
  localRecognitionEnabled: boolean;
  onToggleLocalRecognition: () => void;
  remoteRecognitionEnabled: boolean;
  onToggleRemoteRecognition: () => void;
  settings: RecognitionSettings;
  localIsDetecting: boolean;
  remoteIsDetecting: boolean;
}

export function VideoDisplay({
  localVideoRef,
  localCanvasRef,
  remoteVideoRef,
  remoteCanvasRef,
  isInCall,
  hasRemoteStream,
  isCameraActive,
  isCameraStarting,
  isModelsLoading,
  localRecognitionEnabled,
  onToggleLocalRecognition,
  remoteRecognitionEnabled,
  onToggleRemoteRecognition,
  settings,
  localIsDetecting,
  remoteIsDetecting,
}: VideoDisplayProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleVideoClick = (videoRef: RefObject<HTMLVideoElement | null>) => {
    if (videoRef.current?.paused) {
      videoRef.current.play().catch((err) => {
        console.error("Error playing video:", err);
      });
    }
  };

  // Prevent hydration mismatch by only rendering after mount
  if (!isMounted) {
    return (
      <div className="grid grid-cols-1 gap-4">
        <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gray-900">
          <div className="absolute inset-0 flex items-center justify-center text-white">
            <p>Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`grid gap-4 ${isInCall && hasRemoteStream ? "grid-cols-2" : "grid-cols-1"}`}
    >
      {/* Local Video */}
      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gray-900">
        <video
          ref={localVideoRef}
          autoPlay
          playsInline
          muted
          className="h-full w-full cursor-pointer object-cover"
          onClick={() => handleVideoClick(localVideoRef)}
        />
        <canvas
          ref={localCanvasRef}
          className={`pointer-events-none absolute top-0 left-0 h-full w-full ${
            settings.showOverlay && localRecognitionEnabled ? "" : "hidden"
          }`}
        />
        {!isCameraActive && (isCameraStarting || isModelsLoading) && (
          <div className="absolute inset-0 flex items-center justify-center text-white">
            <p>{isModelsLoading ? "Loading models..." : "Loading camera..."}</p>
          </div>
        )}
        <div className="absolute bottom-2 left-2 flex items-center gap-2">
          <span className="rounded-md bg-black/50 px-2 py-1 text-xs text-white">
            You
          </span>
          {localRecognitionEnabled && localIsDetecting && (
            <span className="rounded-md bg-green-500/70 px-2 py-1 text-xs text-white">
              🔍 Recognizing
            </span>
          )}
        </div>
        <div className="absolute top-2 right-2">
          <Button
            size="sm"
            variant={localRecognitionEnabled ? "default" : "outline"}
            onClick={onToggleLocalRecognition}
            className="bg-black/50 backdrop-blur-sm"
          >
            {localRecognitionEnabled ? "🔍 On" : "🔍 Off"}
          </Button>
        </div>
      </div>

      {/* Remote Video */}
      {isInCall && (
        <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gray-900">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="h-full w-full cursor-pointer object-cover"
            onClick={() => handleVideoClick(remoteVideoRef)}
            title="Click to play if video doesn't start"
          />
          <canvas
            ref={remoteCanvasRef}
            className={`pointer-events-none absolute top-0 left-0 h-full w-full ${
              settings.showOverlay && remoteRecognitionEnabled ? "" : "hidden"
            }`}
          />
          {!hasRemoteStream && (
            <div className="absolute inset-0 flex items-center justify-center text-white">
              <p>Waiting for remote stream...</p>
            </div>
          )}
          <div className="absolute bottom-2 left-2 flex items-center gap-2">
            <span className="rounded-md bg-black/50 px-2 py-1 text-xs text-white">
              Remote
            </span>
            {remoteRecognitionEnabled && remoteIsDetecting && (
              <span className="rounded-md bg-green-500/70 px-2 py-1 text-xs text-white">
                🔍 Recognizing
              </span>
            )}
          </div>
          <div className="absolute top-2 right-2">
            <Button
              size="sm"
              variant={remoteRecognitionEnabled ? "default" : "outline"}
              onClick={onToggleRemoteRecognition}
              className="bg-black/50 backdrop-blur-sm"
            >
              {remoteRecognitionEnabled ? "🔍 On" : "🔍 Off"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
