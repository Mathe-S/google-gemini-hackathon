import { useRef, useState, useCallback } from "react";

interface UseCameraOptions {
  onCameraStart?: () => void;
  onCameraStop?: () => void;
}

export function useCamera(options: UseCameraOptions = {}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  // Destructure callbacks to avoid dependency issues
  const { onCameraStart, onCameraStop } = options;

  const startCamera = useCallback(async () => {
    try {
      setError(null);
      setIsCameraStarting(true);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "user",
        },
        audio: true, // Enable audio for P2P calls
      });

      console.log("[Camera] Media stream obtained", {
        id: mediaStream.id,
        videoTracks: mediaStream.getVideoTracks().length,
        audioTracks: mediaStream.getAudioTracks().length,
        videoTrackSettings: mediaStream.getVideoTracks()[0]?.getSettings(),
      });

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        streamRef.current = mediaStream;
        setStream(mediaStream);
        setIsCameraActive(true);
        setIsCameraStarting(false);
        onCameraStart?.();
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setIsCameraStarting(false);
      streamRef.current = null;
      if (err instanceof Error) {
        setError(`Failed to access camera: ${err.message}`);
      } else {
        setError(
          "Failed to access camera. Please ensure you have granted camera and microphone permissions.",
        );
      }
    }
  }, [onCameraStart]);

  const stopCamera = useCallback(() => {
    console.log(
      "[useCamera] Stopping camera, stream exists:",
      !!streamRef.current,
    );
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        console.log("[useCamera] Stopping track:", track.kind, track.label);
        track.stop();
      });
      streamRef.current = null;
    }
    setStream(null);
    setIsCameraActive(false);
    setIsCameraStarting(false);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    onCameraStop?.();
  }, [onCameraStop]);

  return {
    videoRef,
    isCameraActive,
    isCameraStarting,
    error,
    stream,
    startCamera,
    stopCamera,
  };
}
