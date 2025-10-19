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
import { useMeetingAssistant } from "~/hooks/useMeetingAssistant";
import { TranscriptPanel, type TranscriptMessage } from "~/components/camera/TranscriptPanel";
import { AgentRecommendationsPanel, type Agent } from "~/components/camera/AgentRecommendationsPanel";
import { NewPeoplePanel } from "~/components/camera/NewPeoplePanel";
import { useTranscriptSync } from "~/hooks/useTranscriptSync";
import { useTranscriptSummarization } from "~/hooks/useTranscriptSummarization";
import { useAgentRecommendations } from "~/hooks/useAgentRecommendations";
import { Mic, MicOff } from "lucide-react";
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
import { usePreMeetingBrief } from "~/hooks/usePreMeetingBrief";
import { PreMeetingBriefModal, type PreMeetingBriefData } from "~/components/camera/PreMeetingBriefModal";
import { MeetingRemindersPanel } from "~/components/camera/MeetingRemindersPanel";
import { toast } from "sonner";

export default function CameraPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteCanvasRef = useRef<HTMLCanvasElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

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

  // Panel states
  const [isTranscriptMinimized, setIsTranscriptMinimized] = useState(false);
  const [isAgentsMinimized, setIsAgentsMinimized] = useState(false);
  const [isNewPeopleMinimized, setIsNewPeopleMinimized] = useState(false);
  const [isRemindersMinimized, setIsRemindersMinimized] = useState(false);

  // Pre-meeting brief state
  const [showPreMeetingBrief, setShowPreMeetingBrief] = useState(true); // Auto-show on load
  const [briefDismissed, setBriefDismissed] = useState(false); // Track if user dismissed it
  const [parsedBrief, setParsedBrief] = useState<{
    objectives: string[];
    reminders: string[];
    participants: string[];
    context: string;
  } | null>(null);
  const [completedItems, setCompletedItems] = useState<Set<number>>(new Set());

  // Transcript and audio state
  const [transcriptMessages, setTranscriptMessages] = useState<TranscriptMessage[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [callStartTime, setCallStartTime] = useState<number | null>(null);
  const [meetingId, setMeetingId] = useState<string>("");
  const processedTranscriptIds = useRef(new Set<string>());
  const lastTranscriptLength = useRef(0);
  
  // Track which person is being captured and which have been processed
  const [capturingPersonId, setCapturingPersonId] = useState<string | null>(null);
  const processedPeopleIds = useRef(new Set<string>());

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
    remoteAudioRef,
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

  // Transcript sync with PeerJS data channel
  const transcriptSync = useTranscriptSync({
    myPeerId: peerConnection.myPeerId,
    remotePeerId: peerConnection.remotePeerId,
    isInCall: peerConnection.isInCall,
    peer: peerConnection.peer,
    onReceiveTranscript: (message) => {
      // Add received transcript to panel (with deduplication)
      const messageId = `${message.userId}_${message.timestamp}_${message.text.substring(0, 20)}`;
      if (!processedTranscriptIds.current.has(messageId)) {
        processedTranscriptIds.current.add(messageId);
        setTranscriptMessages((prev) => [...prev, message]);
      }
    },
  });

  // Transcript summarization
  const { summarizeTranscript, isSaving } = useTranscriptSummarization();

  // Agent recommendations (replaces overlay AgentRecommender component)
  const { agents: recommendedAgents } = useAgentRecommendations({
    transcript: fullTranscript,
  });

  // Pre-meeting brief hook
  const preMeetingBrief = usePreMeetingBrief();

  // Handle pre-meeting brief completion
  const handleBriefComplete = async (briefData: PreMeetingBriefData) => {
    try {
      // Parse the brief with AI
      const parsed = await preMeetingBrief.parseBriefWithAI(briefData);
      setParsedBrief(parsed);
      preMeetingBrief.saveBrief(briefData);
      setShowPreMeetingBrief(false);
      setBriefDismissed(true);
      toast.success("Pre-meeting brief saved! Reminders will appear during your call.");
    } catch (error) {
      console.error("Error processing brief:", error);
      toast.error("Failed to process brief. Please try again.");
    }
  };

  // Handle skipping the brief
  const handleSkipBrief = () => {
    setShowPreMeetingBrief(false);
    setBriefDismissed(true);
  };

  // Handle marking items as complete
  const handleMarkComplete = (index: number) => {
    setCompletedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  };

  // Handle mute toggle
  const toggleMute = () => {
    if (camera.stream) {
      const audioTrack = camera.stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
        toast.info(audioTrack.enabled ? "Microphone unmuted" : "Microphone muted");
      }
    }
  };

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

  // Sync local transcript to panel and remote peer (FIXED: Deduplication)
  useEffect(() => {
    // Only process when new transcripts are added
    if (transcriptHistory.length > lastTranscriptLength.current) {
      const newTranscripts = transcriptHistory.slice(lastTranscriptLength.current);
      lastTranscriptLength.current = transcriptHistory.length;
      
      newTranscripts.forEach((text) => {
        // Create unique ID for deduplication
        const messageId = `${peerConnection.myPeerId}_${Date.now()}_${text.substring(0, 20)}`;
        
        // Skip if already processed
        if (processedTranscriptIds.current.has(messageId)) {
          return;
        }
        processedTranscriptIds.current.add(messageId);
        
        const message: TranscriptMessage = {
          userId: peerConnection.myPeerId,
          text,
          timestamp: Date.now(),
          isLocal: true,
          isFinal: true,
        };
        setTranscriptMessages((prev) => [...prev, message]);
        
        // Send to remote peer if in call
        if (peerConnection.isInCall) {
          transcriptSync.sendTranscript(text, true);
        }
      });
    }
  }, [transcriptHistory, peerConnection.myPeerId, peerConnection.isInCall, transcriptSync]);

  // Update live transcript (non-final) - Add to panel AND send to remote
  useEffect(() => {
    if (liveTranscript && liveTranscript.trim().length > 0) {
      // Add/update live transcript in panel
      const liveMessage: TranscriptMessage = {
        userId: peerConnection.myPeerId,
        text: liveTranscript,
        timestamp: Date.now(),
        isLocal: true,
        isFinal: false,
      };
      
      setTranscriptMessages((prev) => {
        // Remove any previous live message from same user
        const withoutLive = prev.filter(msg => msg.isFinal || msg.userId !== peerConnection.myPeerId);
        return [...withoutLive, liveMessage];
      });
      
      // Send to remote peer if in call
      if (peerConnection.isInCall) {
        transcriptSync.sendTranscript(liveTranscript, false);
      }
    }
  }, [liveTranscript, peerConnection.myPeerId, peerConnection.isInCall, transcriptSync]);

  // Track call start/end for summarization
  useEffect(() => {
    if (peerConnection.isInCall && !callStartTime) {
      // Call started
      const startTime = Date.now();
      setCallStartTime(startTime);
      const newMeetingId = `meeting_${peerConnection.myPeerId}_${peerConnection.remotePeerId}_${startTime}`;
      setMeetingId(newMeetingId);
      console.log("[Meeting] Call started:", newMeetingId);
    } else if (!peerConnection.isInCall && callStartTime) {
      // Call ended - trigger summarization
      const duration = Math.floor((Date.now() - callStartTime) / 1000);
      console.log("[Meeting] Call ended, duration:", duration, "seconds");

      // Get full transcript
      const fullTranscriptText = transcriptMessages
        .map((msg) => `${msg.isLocal ? "You" : "Other"}: ${msg.text}`)
        .join("\n");

      if (fullTranscriptText.length > 50) {
        console.log("[Meeting] Generating summary...");
        void summarizeTranscript(
          fullTranscriptText,
          meetingId,
          peerConnection.myPeerId,
          [peerConnection.myPeerId, peerConnection.remotePeerId],
          duration,
        );
      } else {
        console.log("[Meeting] Transcript too short for summarization");
      }

      // Reset state
      setCallStartTime(null);
      setMeetingId("");
    }
  }, [
    peerConnection.isInCall,
    callStartTime,
    peerConnection.myPeerId,
    peerConnection.remotePeerId,
    transcriptMessages,
    meetingId,
    summarizeTranscript,
  ]);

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
    <div className="flex h-screen flex-col overflow-hidden bg-gray-50">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white p-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <CameraHeader
            dbStats={dbStats}
            onSettingsClick={() => setShowSettings(true)}
          />
        </div>
      </div>

      {/* Connection Card */}
      <div className="border-b border-gray-200 bg-white p-4">
        <div className="mx-auto max-w-7xl">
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
            onSetBrief={briefDismissed ? () => setShowPreMeetingBrief(true) : undefined}
            hasBrief={!!parsedBrief}
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Side - Video Area (70%) */}
        <div className="flex flex-1 flex-col overflow-y-auto p-4">
          <Card className="flex-1 p-6">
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

            {/* Speech Recognition Controls - REMOVED TRANSCRIPT DISPLAY */}
            {camera.isCameraActive && (
              <div className="flex gap-4">
                {!isListening ? (
                  <Button
                    onClick={startMeetingListening}
                    className="flex-1 bg-white text-black hover:bg-gray-100"
                  >
                    🎤 Start Listening
                  </Button>
                ) : (
                  <Button
                    onClick={stopMeetingListening}
                    className="flex-1 bg-red-600 text-white hover:bg-red-700"
                  >
                    ⏹️ Stop Listening
                  </Button>
                )}
              </div>
            )}
            
            {/* Speech Error Display */}
            {speechError && (
              <div className="rounded-lg bg-red-100 p-3 text-sm text-red-800">
                {speechError}
              </div>
            )}

            {/* Mute Button */}
            {camera.isCameraActive && (
              <Button
                onClick={toggleMute}
                variant="outline"
                className={`flex items-center gap-2 ${
                  isMuted
                    ? "border-red-500 text-red-400 hover:bg-red-500/10"
                    : "border-blue-500 text-blue-400 hover:bg-blue-500/10"
                }`}
              >
                {isMuted ? (
                  <>
                    <MicOff className="h-4 w-4" />
                    Unmute
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    Mute
                  </>
                )}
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
        </div>

        {/* Right Sidebar - Panels (30%) - Dynamic sizing based on minimize state */}
        <div className="flex w-96 flex-col border-l border-gray-200 bg-white">
          {/* Meeting Reminders Panel - Shows pre-meeting brief */}
          {parsedBrief && (
            <div className={isRemindersMinimized ? "h-auto" : "flex-1 overflow-y-auto"}>
              <MeetingRemindersPanel
                objectives={parsedBrief.objectives}
                reminders={parsedBrief.reminders}
                participants={parsedBrief.participants}
                context={parsedBrief.context}
                isMinimized={isRemindersMinimized}
                onToggleMinimize={() => setIsRemindersMinimized(!isRemindersMinimized)}
                onMarkComplete={handleMarkComplete}
                completedItems={completedItems}
              />
            </div>
          )}

          {/* Transcript Panel - Expands when minimized */}
          <div className={isTranscriptMinimized ? "h-auto border-t border-gray-200" : "flex-1 overflow-y-auto border-t border-gray-200"}>
            <TranscriptPanel
              messages={transcriptMessages}
              isMinimized={isTranscriptMinimized}
              onToggleMinimize={() => setIsTranscriptMinimized(!isTranscriptMinimized)}
              localUserId="You"
              remoteUserId={peerConnection.remotePeerId || "Other"}
            />
          </div>

          {/* Agent Recommendations Panel - Expands when others minimized */}
          <div className={isAgentsMinimized ? "h-auto border-t border-gray-200" : "flex-1 overflow-y-auto border-t border-gray-200"}>
            <AgentRecommendationsPanel
              isMinimized={isAgentsMinimized}
              onToggleMinimize={() => setIsAgentsMinimized(!isAgentsMinimized)}
              userId={peerConnection.myPeerId}
              agents={recommendedAgents}
            />
          </div>

          {/* New People Detection Panel - Expands when others minimized */}
          <div className={isNewPeopleMinimized ? "h-auto border-t border-gray-200" : "flex-1 overflow-y-auto border-t border-gray-200"}>
            <NewPeoplePanel
              isMinimized={isNewPeopleMinimized}
              onToggleMinimize={() => setIsNewPeopleMinimized(!isNewPeopleMinimized)}
              videoRef={remoteVideoRef}
              enabled={camera.isCameraActive}
              expectedParticipants={parsedBrief?.participants.map(p => p) || []}
              detectedPeople={notificationQueue.queue
                .filter(item => 
                  item.unknown.id !== capturingPersonId && // Hide person being captured
                  !processedPeopleIds.current.has(item.unknown.id) // Hide processed people
                )
                .map(item => ({
                  id: item.unknown.id,
                  timestamp: item.unknown.firstSeen,
                  thumbnail: item.unknown.croppedImage,
                  detectionCount: item.unknown.detectionCount,
                  isCapturing: item.unknown.id === capturingPersonId,
                  captureProgress: item.unknown.id === capturingPersonId && unknownPersonHandler.captureProgress
                    ? { current: unknownPersonHandler.captureProgress.current, total: unknownPersonHandler.captureProgress.total }
                    : undefined,
                }))}
              onNamePerson={async (personId, name) => {
                // Find the notification for this person
                const notification = notificationQueue.queue.find(
                  item => item.unknown.id === personId
                );
                if (notification) {
                  // Mark as processed immediately to hide from panel
                  processedPeopleIds.current.add(personId);
                  setCapturingPersonId(personId);
                  
                  // Use the existing handler to submit the name
                  await unknownPersonHandler.handleSubmitName(
                    name,
                    notification,
                    notificationQueue.removeFromQueue,
                  );
                  
                  // Clear capturing state (but keep in processedPeopleIds)
                  setCapturingPersonId(null);
                }
              }}
              onDismissPerson={(personId) => {
                // Find the notification for this person
                const notification = notificationQueue.queue.find(
                  item => item.unknown.id === personId
                );
                if (notification) {
                  // Mark as processed immediately to hide from panel
                  processedPeopleIds.current.add(personId);
                  
                  // Use the existing handler to dismiss
                  unknownPersonHandler.handleDismissNotification(
                    notification,
                    notificationQueue.removeFromQueue,
                  );
                }
              }}
            />
          </div>
        </div>
      </div>

      {/* Hidden audio element for remote audio */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Unknown Person Notification - DISABLED: Using NewPeoplePanel in sidebar instead */}
      {/* New people detections now appear in the right sidebar "New People Detected" panel */}

      {/* Settings Panel */}
      {showSettings && (
        <SettingsPanel
          settings={settings}
          onSettingsChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
          onReset={handleSettingsReset}
        />
      )}

      {/* Pre-Meeting Brief Modal - Auto-shows on load */}
      <PreMeetingBriefModal
        isOpen={showPreMeetingBrief}
        onClose={handleSkipBrief}
        onComplete={handleBriefComplete}
        isRecording={preMeetingBrief.isRecording}
        onStartRecording={preMeetingBrief.startRecording}
        onStopRecording={preMeetingBrief.stopRecording}
        liveTranscript={preMeetingBrief.liveTranscript}
        recordingStatus={preMeetingBrief.status}
        onParseTranscript={preMeetingBrief.parseTranscriptForAutoFill}
      />

      {/* Agent Recommender - REMOVED: Now using AgentRecommendationsPanel in sidebar */}
      {/* Data is passed via recommendedAgents state */}
    </div>
  );
}
