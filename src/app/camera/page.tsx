"use client";

import { useEffect, useRef, useState } from "react";
import { Card } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { loadFaceDetectionModels } from "~/lib/face-detection";
import { getRecognitionStats } from "~/lib/face-recognition-manager";
import { initDatabase, getDatabaseStats } from "~/lib/face-database";
import { UnknownPersonNotification } from "~/components/unknown-person-notification";
import { useNotificationQueue } from "~/hooks/use-notification-queue";
import { SettingsPanel } from "~/components/settings-panel";
import {
  loadSettings,
  saveSettings,
  resetSettings,
  type RecognitionSettings,
} from "~/lib/settings";
import { AgentRecommender } from "~/components/AgentRecommender";
import { useMeetingAssistant } from "~/hooks/useMeetingAssistant";
import { CameraHeader } from "~/components/camera/CameraHeader";
import { P2PConnectionCard } from "~/components/camera/P2PConnectionCard";
import { VideoDisplay } from "~/components/camera/VideoDisplay";
import { CameraControls } from "~/components/camera/CameraControls";
import { SpeechControls } from "~/components/camera/SpeechControls";
import { StatsDisplay } from "~/components/camera/StatsDisplay";
import { useCamera } from "~/hooks/useCamera";
import { useFaceDetection } from "~/hooks/useFaceDetection";
import { useRemoteFaceDetection } from "~/hooks/useRemoteFaceDetection";
import { usePeerConnection } from "~/hooks/usePeerConnection";
import { useUnknownPersonHandler } from "~/hooks/useUnknownPersonHandler";
import { toast } from "sonner";

export default function CameraPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteCanvasRef = useRef<HTMLCanvasElement>(null);

  // Models and database state
  const [isModelsLoading, setIsModelsLoading] = useState(false);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [dbStats, setDbStats] = useState({
    peopleCount: 0,
    pendingUnknownsCount: 0,
  });

  // Recognition toggles
  const [localRecognitionEnabled, setLocalRecognitionEnabled] = useState(true);
  const [remoteRecognitionEnabled, setRemoteRecognitionEnabled] =
    useState(true);

  // Settings
  const [settings, setSettings] = useState<RecognitionSettings>(() =>
    loadSettings(),
  );
  const [showSettings, setShowSettings] = useState(false);

  // Optional features
  const [showTranscript, setShowTranscript] = useState(true);
  const [showAgentRecommender, setShowAgentRecommender] = useState(true);

  // Notification system
  const [notificationRefreshTrigger, setNotificationRefreshTrigger] =
    useState(0);
  const notificationQueue = useNotificationQueue(notificationRefreshTrigger);

  // Custom hooks
  const camera = useCamera({
    onCameraStart: () => {
      if (modelsLoaded) {
        localFaceDetection.startDetection();
      }
    },
    onCameraStop: () => {
      localFaceDetection.stopDetection();
    },
  });

  const localFaceDetection = useFaceDetection({
    videoRef: camera.videoRef,
    canvasRef,
    settings,
    enabled: localRecognitionEnabled,
    isActive: camera.isCameraActive && modelsLoaded,
    onStatsUpdate: setDbStats,
  });

  const peerConnection = usePeerConnection({
    stream: camera.stream,
    remoteVideoRef,
  });

  const remoteFaceDetection = useRemoteFaceDetection({
    videoRef: remoteVideoRef,
    canvasRef: remoteCanvasRef,
    settings,
    enabled: remoteRecognitionEnabled,
    hasStream: !!peerConnection.remoteStream,
    onStatsUpdate: setDbStats,
  });

  const unknownPersonHandler = useUnknownPersonHandler({
    videoRef: camera.videoRef,
    onStatsUpdate: setDbStats,
    onRefreshQueue: () => setNotificationRefreshTrigger((prev) => prev + 1),
    onStopDetection: localFaceDetection.stopDetection,
    onStartDetection: localFaceDetection.startDetection,
  });

  // Speech recognition state
  const {
    isListening,
    status: speechStatus,
    liveTranscript,
    transcriptHistory,
    startListening: startMeetingListening,
    stopListening: stopMeetingListening,
    error: speechError,
  } = useMeetingAssistant();

  const fullTranscript = transcriptHistory.join(" ") + " " + liveTranscript;

  // Initialize database and load models on mount
  useEffect(() => {
    async function initializeSystem() {
      try {
        await initDatabase();
        console.log("[Camera] Database initialized");

        setIsModelsLoading(true);
        await loadFaceDetectionModels();
        setModelsLoaded(true);
        console.log("[Camera] Models loaded successfully");

        const stats = await getDatabaseStats();
        setDbStats(stats);
      } catch (err) {
        console.error("[Camera] Error initializing:", err);
        toast.error(
          "Failed to initialize face detection system. See console for details.",
        );
      } finally {
        setIsModelsLoading(false);
      }
    }

    void initializeSystem();
  }, []);

  // Update canvas size to match local video
  useEffect(() => {
    if (camera.videoRef.current && canvasRef.current) {
      const updateCanvasSize = () => {
        const video = camera.videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
      };

      const video = camera.videoRef.current;
      video.addEventListener("loadedmetadata", updateCanvasSize);
      return () =>
        video.removeEventListener("loadedmetadata", updateCanvasSize);
    }
  }, [camera.videoRef]);

  // Set up remote video stream and canvas
  useEffect(() => {
    const video = remoteVideoRef.current;
    const canvas = remoteCanvasRef.current;

    if (peerConnection.remoteStream && video) {
      console.log("[Camera] Setting up remote video stream", {
        streamId: peerConnection.remoteStream.id,
        videoTracks: peerConnection.remoteStream.getVideoTracks().length,
        audioTracks: peerConnection.remoteStream.getAudioTracks().length,
      });

      // Set srcObject if it's not already set
      if (video.srcObject !== peerConnection.remoteStream) {
        video.srcObject = peerConnection.remoteStream;
        console.log("[Camera] Set remote video srcObject");

        // Try to play the video
        video.play().catch((err) => {
          console.error("[Camera] Error playing remote video:", err);
          toast.error("Click the remote video to start playback");
        });
      }

      // Update canvas size when metadata loads
      const updateRemoteCanvasSize = () => {
        if (video && canvas) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          console.log("[Camera] Remote video dimensions:", {
            width: video.videoWidth,
            height: video.videoHeight,
          });
        }
      };

      video.addEventListener("loadedmetadata", updateRemoteCanvasSize);

      // Also check if metadata is already loaded
      if (video.readyState >= 1) {
        updateRemoteCanvasSize();
      }

      return () => {
        video.removeEventListener("loadedmetadata", updateRemoteCanvasSize);
      };
    } else if (!peerConnection.remoteStream && video?.srcObject) {
      // Clear srcObject when stream is removed
      console.log("[Camera] Clearing remote video srcObject");
      video.srcObject = null;
    }
  }, [peerConnection.remoteStream]);

  // Start camera when models are loaded
  useEffect(() => {
    if (modelsLoaded && !camera.isCameraActive && !isModelsLoading) {
      void camera.startCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelsLoaded]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      console.log("[Camera] Component unmounting, stopping camera");
      camera.stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

    if (newSettings.detectionInterval !== settings.detectionInterval) {
      if (localFaceDetection.isDetecting) {
        localFaceDetection.stopDetection();
        setTimeout(() => {
          if (modelsLoaded && camera.isCameraActive) {
            localFaceDetection.startDetection();
          }
        }, 100);
      }
    }

    toast.success("Settings updated");
  };

  const handleSettingsReset = () => {
    const defaults = resetSettings();
    setSettings(defaults);

    if (localFaceDetection.isDetecting) {
      localFaceDetection.stopDetection();
      setTimeout(() => {
        if (modelsLoaded && camera.isCameraActive) {
          localFaceDetection.startDetection();
        }
      }, 100);
    }

    toast.success("Settings reset to defaults");
  };

  const handleToggleOverlay = () => {
    handleSettingsChange({
      ...settings,
      showOverlay: !settings.showOverlay,
    });
  };

  const stats = getRecognitionStats(localFaceDetection.recognitionResults);
  const remoteStats = getRecognitionStats(
    remoteFaceDetection.recognitionResults,
  );

  return (
    <div className="container mx-auto p-8">
      <div className="flex flex-col items-center gap-6">
        <CameraHeader
          dbStats={dbStats}
          onSettingsClick={() => setShowSettings(true)}
        />

        <P2PConnectionCard
          myPeerId={peerConnection.myPeerId}
          peerConnectionState={peerConnection.peerConnectionState}
          isInCall={peerConnection.isInCall}
          remotePeerId={peerConnection.remotePeerId}
          onRemotePeerIdChange={peerConnection.setRemotePeerId}
          onCopyPeerId={peerConnection.copyPeerId}
          onShareLink={peerConnection.shareLink}
          onCallPeer={() => void peerConnection.callPeer()}
          onEndCall={peerConnection.endCall}
          isCameraActive={camera.isCameraActive}
        />

        <Card className="w-full max-w-4xl p-6">
          <div className="flex flex-col gap-4">
            {/* Loading indicator */}
            {isModelsLoading && (
              <div className="rounded-lg bg-blue-100 p-4 text-blue-800">
                Loading face detection models...
              </div>
            )}

            {/* Error display */}
            {camera.error && (
              <div className="rounded-lg bg-red-100 p-4 text-red-800">
                {camera.error}
              </div>
            )}

            {/* Video Grid */}
            <div
              className={`grid gap-4 ${peerConnection.isInCall && peerConnection.remoteStream ? "md:grid-cols-2" : "grid-cols-1"}`}
            >
              {/* Local Video */}
              <VideoDisplay
                videoRef={camera.videoRef}
                canvasRef={canvasRef}
                isCameraActive={camera.isCameraActive}
                isCameraStarting={camera.isCameraStarting}
                isModelsLoading={isModelsLoading}
                isDetecting={localFaceDetection.isDetecting}
                showOverlay={settings.showOverlay}
                recognitionEnabled={localRecognitionEnabled}
                onToggleRecognition={() =>
                  setLocalRecognitionEnabled(!localRecognitionEnabled)
                }
                label="You"
                error={camera.error}
              />

              {/* Remote Video */}
              {peerConnection.isInCall && peerConnection.remoteStream && (
                <div className="relative">
                  <VideoDisplay
                    videoRef={remoteVideoRef}
                    canvasRef={remoteCanvasRef}
                    isCameraActive={true}
                    isCameraStarting={false}
                    isModelsLoading={false}
                    isDetecting={remoteFaceDetection.isDetecting}
                    showOverlay={settings.showOverlay}
                    recognitionEnabled={remoteRecognitionEnabled}
                    onToggleRecognition={() =>
                      setRemoteRecognitionEnabled(!remoteRecognitionEnabled)
                    }
                    label="Remote"
                  />
                  {/* Debug button */}
                  <Button
                    size="sm"
                    variant="outline"
                    className="absolute top-12 right-2 z-10 bg-black/50 text-white backdrop-blur-sm"
                    onClick={() => {
                      const video = remoteVideoRef.current;
                      const stream = peerConnection.remoteStream;
                      console.log("[Debug] Remote video state:", {
                        videoElement: !!video,
                        srcObject: !!video?.srcObject,
                        paused: video?.paused,
                        readyState: video?.readyState,
                        videoWidth: video?.videoWidth,
                        videoHeight: video?.videoHeight,
                        muted: video?.muted,
                        stream: stream
                          ? {
                              id: stream.id,
                              active: stream.active,
                              videoTracks: stream.getVideoTracks().length,
                              audioTracks: stream.getAudioTracks().length,
                            }
                          : null,
                      });
                      toast.info("Check console for video debug info");
                    }}
                  >
                    🐛 Debug
                  </Button>
                </div>
              )}
            </div>

            {/* Camera Controls */}
            <CameraControls
              isCameraActive={camera.isCameraActive}
              modelsLoaded={modelsLoaded}
              showOverlay={settings.showOverlay}
              onStartCamera={camera.startCamera}
              onStopCamera={camera.stopCamera}
              onToggleOverlay={handleToggleOverlay}
            />

            {/* Speech Recognition Controls */}
            <SpeechControls
              isListening={isListening}
              isCameraActive={camera.isCameraActive}
              speechStatus={speechStatus}
              speechError={speechError}
              liveTranscript={liveTranscript}
              transcriptHistory={transcriptHistory}
              onStartListening={startMeetingListening}
              onStopListening={stopMeetingListening}
              showTranscript={showTranscript}
              onToggleTranscript={() => setShowTranscript(!showTranscript)}
            />

            {/* Agent Recommender Toggle */}
            {camera.isCameraActive && (
              <Button
                onClick={() => setShowAgentRecommender(!showAgentRecommender)}
                variant="outline"
                className="border-emerald-500 text-emerald-400 hover:bg-emerald-500/10"
              >
                {showAgentRecommender
                  ? "🤖 Hide Agent Recommender"
                  : "🤖 Show Agent Recommender"}
              </Button>
            )}

            {/* Status and statistics */}
            <StatsDisplay
              isCameraActive={camera.isCameraActive}
              modelsLoaded={modelsLoaded}
              isDetecting={localFaceDetection.isDetecting}
              isRemoteDetecting={remoteFaceDetection.isDetecting}
              isInCall={peerConnection.isInCall}
              hasRemoteStream={!!peerConnection.remoteStream}
              localStats={stats}
              remoteStats={remoteStats}
              dbStats={dbStats}
            />
          </div>
        </Card>

        <div className="max-w-2xl text-center text-sm text-gray-600">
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

      {/* Unknown Person Notification */}
      {camera.isCameraActive && notificationQueue.currentNotification && (
        <UnknownPersonNotification
          unknownId={notificationQueue.currentNotification.unknown.id}
          croppedImage={
            notificationQueue.currentNotification.unknown.croppedImage
          }
          detectionCount={
            notificationQueue.currentNotification.unknown.detectionCount
          }
          onSubmit={(name) =>
            unknownPersonHandler.handleSubmitName(
              name,
              notificationQueue.currentNotification,
              notificationQueue.removeFromQueue,
            )
          }
          onDismiss={() =>
            unknownPersonHandler.handleDismissNotification(
              notificationQueue.currentNotification,
              notificationQueue.removeFromQueue,
            )
          }
          onDismissAll={() =>
            unknownPersonHandler.handleDismissAll(
              notificationQueue.queue,
              notificationQueue.removeFromQueue,
            )
          }
          queueLength={notificationQueue.queueLength}
          isCapturing={unknownPersonHandler.isCapturing}
          captureProgress={
            unknownPersonHandler.captureProgress
              ? {
                  current: unknownPersonHandler.captureProgress.current,
                  total: unknownPersonHandler.captureProgress.total,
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

      {/* Agent Recommender */}
      <AgentRecommender transcript={fullTranscript} />
    </div>
  );
}
