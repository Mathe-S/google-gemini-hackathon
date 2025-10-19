"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { toast } from "sonner";
import { Users, Settings } from "lucide-react";
import {
  loadFaceDetectionModels,
  drawPersonInfoCards,
  type PersonInfo,
} from "~/lib/face-detection";
import {
  recognizeAndProcessFaces,
  formatRecognitionResult,
  getRecognitionStats,
  type RecognitionResult,
} from "~/lib/face-recognition-manager";
import {
  initDatabase,
  getDatabaseStats,
  removePendingUnknown,
} from "~/lib/face-database";
import { UnknownPersonNotification } from "~/components/unknown-person-notification";
import { useNotificationQueue } from "~/hooks/use-notification-queue";
import { capturePersonSamples, type CaptureProgress } from "~/lib/auto-capture";
import { SettingsPanel } from "~/components/settings-panel";
import {
  loadSettings,
  saveSettings,
  resetSettings,
  type RecognitionSettings,
} from "~/lib/settings";
import { AgentRecommender } from "~/components/AgentRecommender";
import { useMeetingAssistant } from "~/hooks/useMeetingAssistant";
import { LiveTranscript } from "~/components/meet/LiveTranscript";

export default function CameraPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const detectionIntervalRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  // Face detection state
  const [isModelsLoading, setIsModelsLoading] = useState(false);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [recognitionResults, setRecognitionResults] = useState<
    RecognitionResult[]
  >([]);
  const [isDetecting, setIsDetecting] = useState(false);
  const [dbStats, setDbStats] = useState({
    peopleCount: 0,
    pendingUnknownsCount: 0,
  });

  // Settings
  const [settings, setSettings] = useState<RecognitionSettings>(() =>
    loadSettings(),
  );
  const [showSettings, setShowSettings] = useState(false);

  // Notification system state
  const [notificationRefreshTrigger, setNotificationRefreshTrigger] =
    useState(0);
  const notificationQueue = useNotificationQueue(notificationRefreshTrigger);

  // Auto-capture state
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureProgress, setCaptureProgress] =
    useState<CaptureProgress | null>(null);

  // Speech recognition state - using Gemini Live API
  const {
    isListening,
    status: speechStatus,
    liveTranscript,
    transcriptHistory,
    startListening: startMeetingListening,
    stopListening: stopMeetingListening,
    error: speechError,
  } = useMeetingAssistant();

  // Combined transcript for agent recommendations
  const fullTranscript = transcriptHistory.join(" ") + " " + liveTranscript;

  // Initialize database and load models on mount
  useEffect(() => {
    async function initializeSystem() {
      try {
        // Initialize IndexedDB
        await initDatabase();
        console.log("[Camera] Database initialized");

        // Load face detection models
        setIsModelsLoading(true);
        await loadFaceDetectionModels();
        setModelsLoaded(true);
        console.log("[Camera] Models loaded successfully");

        // Get initial database stats
        const stats = await getDatabaseStats();
        setDbStats(stats);
      } catch (err) {
        console.error("[Camera] Error initializing:", err);
        setError(
          "Failed to initialize face detection system. See console for details.",
        );
      } finally {
        setIsModelsLoading(false);
      }
    }

    void initializeSystem();
  }, []);

  // Update canvas size to match video
  useEffect(() => {
    if (videoRef.current && canvasRef.current) {
      const updateCanvasSize = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
      };

      const video = videoRef.current;
      video.addEventListener("loadedmetadata", updateCanvasSize);
      return () =>
        video.removeEventListener("loadedmetadata", updateCanvasSize);
    }
  }, []);

  const startCamera = async () => {
    try {
      setError(null);
      setIsCameraStarting(true);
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
        setIsCameraStarting(false);

        // Start face detection if models are loaded
        if (modelsLoaded) {
          startFaceDetection();
        }
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setIsCameraStarting(false);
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
      setIsCameraStarting(false);
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }

    // Stop face detection
    stopFaceDetection();
  };

  const startFaceDetection = () => {
    if (!modelsLoaded || !videoRef.current) {
      console.warn(
        "[Camera] Cannot start detection: models not loaded or video not ready",
      );
      return;
    }

    setIsDetecting(true);
    console.log("[Camera] Starting face detection");

    // Run face detection at intervals
    detectionIntervalRef.current = setInterval(() => {
      void detectAndRecognizeFaces();
    }, settings.detectionInterval);
  };

  const stopFaceDetection = () => {
    setIsDetecting(false);
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    setRecognitionResults([]);

    // Clear canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    }
  };

  const detectAndRecognizeFaces = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || video.readyState !== 4) {
      return;
    }

    try {
      // Recognize faces in the video frame
      const results = await recognizeAndProcessFaces(video, {
        detectionMinConfidence: 0.5,
        matchThreshold: settings.matchThreshold,
        maxFaces: 10,
      });

      setRecognitionResults(results);

      // Update database stats periodically
      if (Math.random() < 0.1) {
        // 10% of the time
        const stats = await getDatabaseStats();
        setDbStats(stats);
      }

      // Draw overlay on canvas
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (settings.showOverlay) {
          // Convert results to PersonInfo format
          const personsInfo: PersonInfo[] = results.map((r) => ({
            name: formatRecognitionResult(r),
            role: r.person?.role,
            company: r.person?.company,
            email: r.person?.email,
            phone: r.person?.phone,
            notes: r.person?.notes,
            confidence: r.confidence,
            isUnknown: r.isUnknown,
          }));

          drawPersonInfoCards(
            canvas,
            results.map((r) => r.face),
            personsInfo,
          );
        }
      }
    } catch (err) {
      console.error("[Camera] Error during face detection:", err);
    }
  };

  // Handle submitting a name for an unknown person
  const handleSubmitName = async (name: string) => {
    const notification = notificationQueue.currentNotification;
    if (!notification || !videoRef.current) return;

    const unknownId = notification.unknown.id;

    try {
      // Pause regular detection during capture
      stopFaceDetection();

      setIsCapturing(true);
      setCaptureProgress({ current: 0, total: 5, status: "capturing" });

      console.log("[Camera] Starting capture for:", name);

      // Capture multiple face samples
      const result = await capturePersonSamples(
        videoRef.current,
        name,
        {
          captureCount: 5,
          intervalMs: 600,
          minConfidence: 0.4, // Lower threshold during capture
        },
        (progress) => {
          console.log("[Camera] Capture progress:", progress);
          setCaptureProgress(progress);
        },
      );

      if (result.success) {
        // Success! Remove from pending unknowns and queue
        await removePendingUnknown(unknownId);
        notificationQueue.removeFromQueue(unknownId);

        // Refresh database stats
        const stats = await getDatabaseStats();
        setDbStats(stats);

        // Refresh notification queue
        setNotificationRefreshTrigger((prev) => prev + 1);

        // Show different messages for new vs updated people
        if (result.wasUpdated) {
          toast.success(`Updated ${name} with new face samples!`, {
            description: `Added ${result.capturedCount} more samples to improve recognition`,
          });
        } else {
          toast.success(`Added ${name} to recognized people!`, {
            description: `Captured ${result.capturedCount} face samples`,
          });
        }
      } else {
        toast.error("Failed to capture face samples", {
          description: result.error ?? "Please try again",
        });
      }
    } catch (error) {
      console.error("[Camera] Error during capture:", error);
      toast.error("An error occurred during capture");
    } finally {
      setIsCapturing(false);
      setCaptureProgress(null);

      // Resume regular detection
      if (modelsLoaded && isCameraActive) {
        startFaceDetection();
      }
    }
  };

  // Handle dismissing a notification
  const handleDismissNotification = async () => {
    const notification = notificationQueue.currentNotification;
    if (!notification) return;

    const unknownId = notification.unknown.id;

    try {
      // Remove from pending unknowns and queue
      await removePendingUnknown(unknownId);
      notificationQueue.removeFromQueue(unknownId);

      // Refresh database stats
      const stats = await getDatabaseStats();
      setDbStats(stats);

      // Refresh notification queue
      setNotificationRefreshTrigger((prev) => prev + 1);

      toast.info("Unknown person dismissed");
    } catch (error) {
      console.error("[Camera] Error dismissing notification:", error);
      toast.error("Failed to dismiss notification");
    }
  };

  // Handle dismissing all notifications
  const handleDismissAll = async () => {
    try {
      // Get all pending unknowns from the queue
      const allUnknowns = notificationQueue.queue;

      if (allUnknowns.length === 0) return;

      // Remove all pending unknowns
      for (const item of allUnknowns) {
        await removePendingUnknown(item.unknown.id);
        notificationQueue.removeFromQueue(item.unknown.id);
      }

      // Refresh database stats
      const stats = await getDatabaseStats();
      setDbStats(stats);

      // Refresh notification queue
      setNotificationRefreshTrigger((prev) => prev + 1);

      toast.info(
        `Dismissed ${allUnknowns.length} unknown ${allUnknowns.length === 1 ? "person" : "people"}`,
      );
    } catch (error) {
      console.error("[Camera] Error dismissing all notifications:", error);
      toast.error("Failed to dismiss all notifications");
    }
  };

  // Refresh notification queue when pending unknowns change
  useEffect(() => {
    if (dbStats.pendingUnknownsCount > 0) {
      setNotificationRefreshTrigger((prev) => prev + 1);
    }
  }, [dbStats.pendingUnknownsCount]);

  // Handle settings changes
  const handleSettingsChange = (newSettings: RecognitionSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);

    // Restart detection if interval changed
    if (newSettings.detectionInterval !== settings.detectionInterval) {
      if (isDetecting) {
        stopFaceDetection();
        // Restart with new interval
        setTimeout(() => {
          if (modelsLoaded && isCameraActive) {
            startFaceDetection();
          }
        }, 100);
      }
    }

    toast.success("Settings updated");
  };

  // Handle settings reset
  const handleSettingsReset = () => {
    const defaults = resetSettings();
    setSettings(defaults);

    // Restart detection with new settings
    if (isDetecting) {
      stopFaceDetection();
      setTimeout(() => {
        if (modelsLoaded && isCameraActive) {
          startFaceDetection();
        }
      }, 100);
    }

    toast.success("Settings reset to defaults");
  };

  // Start camera when component mounts and models are loaded
  useEffect(() => {
    if (modelsLoaded && !isCameraActive && !isModelsLoading) {
      void startCamera();
    }

    // Cleanup function to stop camera when component unmounts
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      stopFaceDetection();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelsLoaded]);

  const stats = getRecognitionStats(recognitionResults);

  return (
    <div className="container mx-auto p-8">
      <div className="flex flex-col items-center gap-6">
        <div className="flex w-full max-w-4xl items-center justify-between">
          <h1 className="text-4xl font-bold">Face Recognition Camera</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowSettings(true)}>
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </Button>
            <Link href="/camera/manage">
              <Button variant="outline">
                <Users className="mr-2 h-4 w-4" />
                Manage People ({dbStats.peopleCount})
              </Button>
            </Link>
          </div>
        </div>

        <Card className="w-full max-w-4xl p-6">
          <div className="flex flex-col gap-4">
            {/* Loading indicator */}
            {isModelsLoading && (
              <div className="rounded-lg bg-blue-100 p-4 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                Loading face detection models...
              </div>
            )}

            {/* Error display */}
            {error && (
              <div className="rounded-lg bg-red-100 p-4 text-red-800 dark:bg-red-900 dark:text-red-200">
                {error}
              </div>
            )}

            {/* Camera and overlay container */}
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gray-900">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {settings.showOverlay && (
                <canvas
                  ref={canvasRef}
                  className="absolute top-0 left-0 h-full w-full"
                />
              )}
              {!isCameraActive &&
                !error &&
                (isCameraStarting || isModelsLoading) && (
                  <div className="absolute inset-0 flex items-center justify-center text-white">
                    <p>
                      {isModelsLoading
                        ? "Loading models..."
                        : "Loading camera..."}
                    </p>
                  </div>
                )}
            </div>

            {/* Controls */}
            <div className="flex gap-4">
              {!isCameraActive ? (
                <Button
                  onClick={startCamera}
                  className="flex-1"
                  disabled={!modelsLoaded}
                >
                  Start Camera
                </Button>
              ) : (
                <>
                  <Button
                    onClick={stopCamera}
                    variant="destructive"
                    className="flex-1"
                  >
                    Stop Camera
                  </Button>
                  <Button
                    onClick={() =>
                      handleSettingsChange({
                        ...settings,
                        showOverlay: !settings.showOverlay,
                      })
                    }
                    variant="outline"
                    className="flex-1"
                  >
                    {settings.showOverlay ? "Hide Overlay" : "Show Overlay"}
                  </Button>
                </>
              )}
            </div>

            {/* Speech Recognition Controls */}
            {isCameraActive && (
              <div className="flex gap-4">
                {!isListening ? (
                  <Button
                    onClick={startMeetingListening}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                  >
                    🎤 Start Listening
                  </Button>
                ) : (
                  <Button
                    onClick={stopMeetingListening}
                    variant="destructive"
                    className="flex-1"
                  >
                    ⏹️ Stop Listening
                  </Button>
                )}
              </div>
            )}

            {/* Speech Error Display */}
            {speechError && (
              <div className="text- red-800 rounded-lg bg-red-100 p-3 text-sm dark:bg-red-900 dark:text-red-200">
                {speechError}
              </div>
            )}

            {/* Transcript Display - Using same component as /meet page */}
            {isCameraActive && (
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

            {/* Status and statistics */}
            {isCameraActive && modelsLoaded && (
              <div className="space-y-2 rounded-lg bg-gray-100 p-4 text-sm dark:bg-gray-800">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Detection Status:</span>
                  <span
                    className={isDetecting ? "text-green-600" : "text-gray-600"}
                  >
                    {isDetecting ? "● Active" : "○ Inactive"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-medium">Faces Detected:</span>
                  <span>{stats.totalFaces}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-medium">Known Faces:</span>
                  <span className="text-green-600">{stats.knownFaces}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-medium">Unknown Faces:</span>
                  <span className="text-red-600">{stats.unknownFaces}</span>
                </div>

                <div className="mt-3 border-t pt-2 dark:border-gray-700">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">People in Database:</span>
                    <span>{dbStats.peopleCount}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Pending Unknowns:</span>
                    <span>{dbStats.pendingUnknownsCount}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>

        <div className="max-w-2xl text-center text-sm text-gray-600 dark:text-gray-400">
          <p>
            This page uses real-time face recognition and speech-to-text. The
            system will detect faces, recognize known people, track unknown
            faces for later identification, and transcribe audio. Agent
            recommendations will appear when specialized help is detected in the
            conversation.
          </p>
          {!modelsLoaded && !isModelsLoading && (
            <p className="mt-2 text-red-600">
              Note: Make sure to run the download-models.sh script to download
              required model files.
            </p>
          )}
        </div>
      </div>

      {/* Unknown Person Notification - only show when camera is active */}
      {isCameraActive && notificationQueue.currentNotification && (
        <UnknownPersonNotification
          unknownId={notificationQueue.currentNotification.unknown.id}
          croppedImage={
            notificationQueue.currentNotification.unknown.croppedImage
          }
          detectionCount={
            notificationQueue.currentNotification.unknown.detectionCount
          }
          onSubmit={handleSubmitName}
          onDismiss={handleDismissNotification}
          onDismissAll={handleDismissAll}
          queueLength={notificationQueue.queueLength}
          isCapturing={isCapturing}
          captureProgress={
            captureProgress
              ? {
                  current: captureProgress.current,
                  total: captureProgress.total,
                }
              : undefined
          }
        />
      )}

      {/* Settings Panel */}
      {showSettings && (
        <SettingsPanel
          settings={settings}
          onSettingsChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
          onReset={handleSettingsReset}
        />
      )}
      {/* Agent Recommender - appears as floating panel when agents are found */}
      <AgentRecommender transcript={fullTranscript} />
    </div>
  );
}
