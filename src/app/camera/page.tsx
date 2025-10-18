"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";

export default function CameraPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const startCamera = async () => {
    try {
      setError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "user",
        },
        audio: false,
      });

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        setStream(mediaStream);
        setIsCameraActive(true);
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      if (err instanceof Error) {
        setError(`Failed to access camera: ${err.message}`);
      } else {
        setError(
          "Failed to access camera. Please ensure you have granted camera permissions.",
        );
      }
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
      setIsCameraActive(false);
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }
  };

  useEffect(() => {
    // Start camera when component mounts
    void startCamera();

    // Cleanup function to stop camera when component unmounts
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="container mx-auto p-8">
      <div className="flex flex-col items-center gap-6">
        <h1 className="text-4xl font-bold">Camera</h1>

        <Card className="w-full max-w-4xl p-6">
          <div className="flex flex-col gap-4">
            {error && (
              <div className="rounded-lg bg-red-100 p-4 text-red-800 dark:bg-red-900 dark:text-red-200">
                {error}
              </div>
            )}

            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gray-900">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {!isCameraActive && !error && (
                <div className="absolute inset-0 flex items-center justify-center text-white">
                  <p>Loading camera...</p>
                </div>
              )}
            </div>

            <div className="flex gap-4">
              {!isCameraActive ? (
                <Button onClick={startCamera} className="flex-1">
                  Start Camera
                </Button>
              ) : (
                <Button
                  onClick={stopCamera}
                  variant="destructive"
                  className="flex-1"
                >
                  Stop Camera
                </Button>
              )}
            </div>

            {isCameraActive && (
              <div className="text-center text-sm text-gray-600 dark:text-gray-400">
                <p>Camera is active</p>
              </div>
            )}
          </div>
        </Card>

        <div className="max-w-2xl text-center text-sm text-gray-600 dark:text-gray-400">
          <p>
            This page uses your device&apos;s camera. You may need to grant
            permission in your browser to access the camera.
          </p>
        </div>
      </div>
    </div>
  );
}
