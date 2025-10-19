"use client";

/**
 * Refactored Camera Page - Main meeting interface
 * Decomposed into smaller hooks and components for maintainability
 */

import { useEffect, useRef, useState } from "react";
import { Card } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { loadFaceDetectionModels } from "~/lib/face-detection";
import { initDatabase, getDatabaseStats } from "~/lib/face-database";
import { useNotificationQueue } from "~/hooks/use-notification-queue";
import { SettingsPanel } from "~/components/settings-panel";
import {
  loadSettings,
  saveSettings,
  resetSettings,
  type RecognitionSettings,
} from "~/lib/settings";
import { useMeetingAssistant } from "~/hooks/useMeetingAssistant";
import { RightSidebar } from "~/components/camera/RightSidebar";
import { useMeetingState } from "~/hooks/useMeetingState";
import { useMeetingTranscripts } from "~/hooks/useMeetingTranscripts";
import { useMeetingLifecycle } from "~/hooks/useMeetingLifecycle";
import { useAgentRecommendations } from "~/hooks/useAgentRecommendations";
import { useActionItemExtraction } from "~/hooks/useActionItemExtraction";
import { useMeetingIntelligence } from "~/hooks/useMeetingIntelligence";
import { useMeetingAttendance } from "~/hooks/useMeetingAttendance";
import {
  createMeetingParticipants,
  filterDetectedPeople,
} from "~/lib/meeting-helpers";
import { Mic, MicOff } from "lucide-react";
import { useCameraHeader } from "~/components/camera-header-provider";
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
import { MeetingSummaryModal } from "~/components/camera/MeetingSummaryModal";
import {
  PreMeetingBriefModal,
  type PreMeetingBriefData,
} from "~/components/camera/PreMeetingBriefModal";
import { toast } from "sonner";

export default function CameraPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteCanvasRef = useRef<HTMLCanvasElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  // Camera header context
  const { setData: setCameraHeaderData } = useCameraHeader();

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

  // Meeting summary modal
  const [showSummaryModal, setShowSummaryModal] = useState(false);

  // Notification system
  const [notificationRefreshTrigger, setNotificationRefreshTrigger] =
    useState(0);
  const notificationQueue = useNotificationQueue(notificationRefreshTrigger);

  // Centralized meeting state management (REFACTORED)
  const meetingState = useMeetingState();
  const { panels, brief, transcript, meeting, refs } = meetingState;

  // Camera and face detection
  const camera = useCamera({
    // No callbacks needed - useFaceDetection has auto-start/stop logic
  });

  const localFaceDetection = useFaceDetection({
    videoRef: camera.videoRef,
    canvasRef,
    settings,
    enabled: localRecognitionEnabled,
    isActive: camera.isCameraActive && modelsLoaded,
    onStatsUpdate: setDbStats,
    onUnknownDetected: () => {
      // Refresh notification queue when new unknown is detected
      setNotificationRefreshTrigger((prev) => prev + 1);
    },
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
    onUnknownDetected: () => {
      // Refresh notification queue when new unknown is detected
      setNotificationRefreshTrigger((prev) => prev + 1);
    },
  });

  const unknownPersonHandler = useUnknownPersonHandler({
    videoRef: camera.videoRef,
    onStatsUpdate: setDbStats,
    onRefreshQueue: () => setNotificationRefreshTrigger((prev) => prev + 1),
    onStopDetection: localFaceDetection.stopDetection,
    onStartDetection: localFaceDetection.startDetection,
  });

  // Speech recognition
  const {
    isListening,
    status: speechStatus,
    liveTranscript,
    transcriptHistory,
    startListening: startMeetingListening,
    stopListening: stopMeetingListening,
    error: speechError,
  } = useMeetingAssistant();

  // Transcript management (REFACTORED)
  const { fullTranscript } = useMeetingTranscripts({
    myPeerId: peerConnection.myPeerId,
    remotePeerId: peerConnection.remotePeerId,
    isInCall: peerConnection.isInCall,
    peer: peerConnection.peer,
    transcriptHistory,
    liveTranscript,
    addTranscriptMessage: transcript.addMessage,
    updateLiveTranscript: transcript.updateLive,
    processedTranscriptIds: refs.processedTranscriptIds,
    lastTranscriptLength: refs.lastTranscriptLength,
  });

  // Meeting lifecycle (REFACTORED)
  useMeetingLifecycle({
    isInCall: peerConnection.isInCall,
    myPeerId: peerConnection.myPeerId,
    remotePeerId: peerConnection.remotePeerId,
    callStartTime: meeting.callStartTime,
    setCallStartTime: meeting.setCallStartTime,
    meetingId: meeting.meetingId,
    setMeetingId: meeting.setMeetingId,
    fullTranscript,
    resetMeetingState: meeting.reset,
    onCallEnd: () => setShowSummaryModal(true),
  });

  // Agent recommendations
  const { agents: recommendedAgents } = useAgentRecommendations({
    transcript: fullTranscript,
  });

  // Action item extraction (REFACTORED)
  const meetingParticipants = createMeetingParticipants(
    brief.parsedBrief?.participants ?? [],
  );
  const actionItemExtraction = useActionItemExtraction({
    transcript: fullTranscript,
    participants: meetingParticipants,
    enabled: peerConnection.isInCall && fullTranscript.length > 100,
  });

  // Pre-meeting brief
  const preMeetingBrief = usePreMeetingBrief();

  // Meeting Intelligence sidebar
  const meetingIntelligence = useMeetingIntelligence();

  // Meeting Attendance tracking
  const meetingAttendance = useMeetingAttendance({
    meetingId: meeting.meetingId,
    expectedParticipants: brief.parsedBrief?.participants ?? [],
    isInCall: peerConnection.isInCall,
  });

  // Prepare participants for sidebar
  const sidebarParticipants = meetingParticipants.map((p) => ({
    id: p.name,
    name: p.name,
    photoUrl: undefined, // Could be enhanced with actual photos from face recognition
  }));

  // Handle pre-meeting brief completion
  const handleBriefComplete = async (briefData: PreMeetingBriefData) => {
    try {
      const parsed = await preMeetingBrief.parseBriefWithAI(briefData);
      brief.setParsedBrief(parsed);
      preMeetingBrief.saveBrief(briefData);
      brief.setShowPreMeetingBrief(false);
      brief.setBriefDismissed(true);
      toast.success(
        "Pre-meeting brief saved! Reminders will appear during your call.",
      );
    } catch (error) {
      console.error("Error processing brief:", error);
      toast.error("Failed to process brief. Please try again.");
    }
  };

  // Handle skipping the brief
  const handleSkipBrief = () => {
    brief.setShowPreMeetingBrief(false);
    brief.setBriefDismissed(true);
  };

  // Handle mute toggle
  const toggleMute = () => {
    if (camera.stream) {
      const audioTrack = camera.stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        transcript.setIsMuted(!audioTrack.enabled);
        toast.info(
          audioTrack.enabled ? "Microphone unmuted" : "Microphone muted",
        );
      }
    }
  };

  // Settings handlers
  const handleSettingsChange = (newSettings: RecognitionSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleSettingsReset = () => {
    const defaultSettings = resetSettings();
    setSettings(defaultSettings);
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
        if (video && canvas && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
      };

      const video = camera.videoRef.current;

      // Listen to multiple events to ensure we catch when video dimensions are available
      video.addEventListener("loadedmetadata", updateCanvasSize);
      video.addEventListener("loadeddata", updateCanvasSize);
      video.addEventListener("canplay", updateCanvasSize);

      // Also try to set size immediately if video is already loaded
      if (video.readyState >= 2 && video.videoWidth > 0) {
        updateCanvasSize();
      }

      // Fallback: check periodically for the first second
      const checkInterval = setInterval(() => {
        if (video.videoWidth > 0) {
          updateCanvasSize();
          clearInterval(checkInterval);
        }
      }, 100);

      // Clear interval after 2 seconds
      const timeoutId = setTimeout(() => {
        clearInterval(checkInterval);
      }, 2000);

      return () => {
        video.removeEventListener("loadedmetadata", updateCanvasSize);
        video.removeEventListener("loadeddata", updateCanvasSize);
        video.removeEventListener("canplay", updateCanvasSize);
        clearInterval(checkInterval);
        clearTimeout(timeoutId);
      };
    }
  }, [camera.videoRef, camera.isCameraActive]);

  // Set up remote video stream and canvas
  useEffect(() => {
    const video = remoteVideoRef.current;
    const canvas = remoteCanvasRef.current;

    if (peerConnection.remoteStream && video) {
      console.log("[Camera] Setting up remote video stream");

      if (video.srcObject !== peerConnection.remoteStream) {
        video.srcObject = peerConnection.remoteStream;
      }

      const updateCanvasSize = () => {
        if (video && canvas && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
      };

      video.addEventListener("loadedmetadata", updateCanvasSize);
      video.addEventListener("loadeddata", updateCanvasSize);
      video.addEventListener("canplay", updateCanvasSize);

      // Fallback interval
      const checkInterval = setInterval(() => {
        if (video.videoWidth > 0) {
          updateCanvasSize();
          clearInterval(checkInterval);
        }
      }, 100);

      const timeoutId = setTimeout(() => {
        clearInterval(checkInterval);
      }, 2000);

      return () => {
        video.removeEventListener("loadedmetadata", updateCanvasSize);
        video.removeEventListener("loadeddata", updateCanvasSize);
        video.removeEventListener("canplay", updateCanvasSize);
        clearInterval(checkInterval);
        clearTimeout(timeoutId);
      };
    }
  }, [peerConnection.remoteStream]);

  // Prepare detected people for display (REFACTORED)
  const detectedPeople = filterDetectedPeople(
    notificationQueue.queue,
    refs.capturingPersonId,
    refs.processedPeopleIds.current,
    unknownPersonHandler.captureProgress,
  );

  // Handle naming a person
  const handleNamePerson = async (personId: string, name: string) => {
    const notification = notificationQueue.queue.find(
      (item) => item.unknown.id === personId,
    );
    if (notification) {
      refs.processedPeopleIds.current.add(personId);
      refs.setCapturingPersonId(personId);

      try {
        // Add person to face recognition database
        await unknownPersonHandler.handleSubmitName(
          name,
          notification,
          notificationQueue.removeFromQueue,
        );

        // Add to meeting attendance if in a call
        if (peerConnection.isInCall && meeting.meetingId) {
          meetingAttendance.addPersonToMeeting(name, personId);
        }

        toast.success(`${name} added to face recognition!`);
      } catch (error) {
        console.error("Error naming person:", error);
        toast.error("Failed to add person. Please try again.");
        refs.processedPeopleIds.current.delete(personId);
      } finally {
        refs.setCapturingPersonId(null);
      }
    }
  };

  // Handle dismissing a person
  const handleDismissPerson = async (personId: string) => {
    const notification = notificationQueue.queue.find(
      (item) => item.unknown.id === personId,
    );
    if (notification) {
      refs.processedPeopleIds.current.add(personId);
      await unknownPersonHandler.handleDismissNotification(
        notification,
        notificationQueue.removeFromQueue,
      );
    }
  };

  // Handle dismissing all people
  const handleDismissAll = async () => {
    if (notificationQueue.queue.length === 0) return;

    // Mark all as processed
    notificationQueue.queue.forEach((item) => {
      refs.processedPeopleIds.current.add(item.unknown.id);
    });

    await unknownPersonHandler.handleDismissAll(
      notificationQueue.queue,
      notificationQueue.clearQueue,
    );
  };

  // Calculate stats from recognition results
  const stats = {
    totalFaces: localFaceDetection.recognitionResults.length,
    knownFaces: localFaceDetection.recognitionResults.filter(
      (r) => !r.isUnknown,
    ).length,
    unknownFaces: localFaceDetection.recognitionResults.filter(
      (r) => r.isUnknown,
    ).length,
  };

  const remoteStats = {
    totalFaces: remoteFaceDetection.recognitionResults.length,
    knownFaces: remoteFaceDetection.recognitionResults.filter(
      (r) => !r.isUnknown,
    ).length,
    unknownFaces: remoteFaceDetection.recognitionResults.filter(
      (r) => r.isUnknown,
    ).length,
  };

  // Update camera header and connection data for the layout
  useEffect(() => {
    setCameraHeaderData({
      header: {
        dbStats,
        onSettingsClick: () => setShowSettings(true),
        isInCall: peerConnection.isInCall,
        actionItems: actionItemExtraction.result?.actionItems ?? [],
        decisions: actionItemExtraction.result?.decisions ?? [],
        isProcessing: actionItemExtraction.isExtracting,
        onExportText: () =>
          meetingIntelligence.exportAsText(
            actionItemExtraction.result?.actionItems ?? [],
            actionItemExtraction.result?.decisions ?? [],
            meeting.meetingId,
            sidebarParticipants,
          ),
        onEmailSummary: () =>
          meetingIntelligence.emailSummary(
            actionItemExtraction.result?.actionItems ?? [],
            actionItemExtraction.result?.decisions ?? [],
            meeting.meetingId,
            sidebarParticipants,
          ),
        onCopySummary: () =>
          void meetingIntelligence.copySummaryToClipboard(
            actionItemExtraction.result?.actionItems ?? [],
            actionItemExtraction.result?.decisions ?? [],
            meeting.meetingId,
            sidebarParticipants,
          ),
      },
      connection: {
        myPeerId: peerConnection.myPeerId,
        peerConnectionState: peerConnection.peerConnectionState,
        isInCall: peerConnection.isInCall,
        remotePeerId: peerConnection.remotePeerId,
        onRemotePeerIdChange: peerConnection.setRemotePeerId,
        onCopyPeerId: peerConnection.copyPeerId,
        onShareLink: peerConnection.shareLink,
        onCallPeer: () => void peerConnection.callPeer(),
        onEndCall: peerConnection.endCall,
        isCameraActive: camera.isCameraActive,
        onSetBrief: brief.briefDismissed
          ? () => brief.setShowPreMeetingBrief(true)
          : undefined,
        hasBrief: !!brief.parsedBrief,
      },
    });

    return () => {
      setCameraHeaderData(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    dbStats.peopleCount,
    dbStats.pendingUnknownsCount,
    peerConnection.isInCall,
    peerConnection.myPeerId,
    peerConnection.remotePeerId,
    peerConnection.peerConnectionState,
    camera.isCameraActive,
    brief.briefDismissed,
    actionItemExtraction.isExtracting,
    meeting.meetingId,
  ]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-gray-50">
      {/* Main Content Area - Header and Connection moved to topbar */}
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
              <VideoDisplay
                localVideoRef={camera.videoRef}
                localCanvasRef={canvasRef}
                remoteVideoRef={remoteVideoRef}
                remoteCanvasRef={remoteCanvasRef}
                isInCall={peerConnection.isInCall}
                hasRemoteStream={!!peerConnection.remoteStream}
                isCameraActive={camera.isCameraActive}
                isCameraStarting={camera.isCameraStarting}
                isModelsLoading={isModelsLoading}
                localRecognitionEnabled={localRecognitionEnabled}
                onToggleLocalRecognition={() =>
                  setLocalRecognitionEnabled(!localRecognitionEnabled)
                }
                remoteRecognitionEnabled={remoteRecognitionEnabled}
                onToggleRemoteRecognition={() =>
                  setRemoteRecognitionEnabled(!remoteRecognitionEnabled)
                }
                settings={settings}
                localIsDetecting={localFaceDetection.isDetecting}
                remoteIsDetecting={remoteFaceDetection.isDetecting}
              />

              {/* Camera Controls */}
              <CameraControls
                isCameraActive={camera.isCameraActive}
                modelsLoaded={modelsLoaded}
                showOverlay={settings.showOverlay}
                onStartCamera={camera.startCamera}
                onStopCamera={camera.stopCamera}
                onToggleOverlay={() =>
                  handleSettingsChange({
                    ...settings,
                    showOverlay: !settings.showOverlay,
                  })
                }
              />

              {/* Speech Recognition Controls */}
              {camera.isCameraActive && (
                <SpeechControls
                  isListening={isListening}
                  isCameraActive={camera.isCameraActive}
                  speechStatus={speechStatus}
                  speechError={speechError}
                  liveTranscript={liveTranscript}
                  transcriptHistory={transcriptHistory}
                  onStartListening={startMeetingListening}
                  onStopListening={stopMeetingListening}
                  showTranscript={false}
                />
              )}

              {/* Mute Button */}
              {camera.isCameraActive && (
                <Button
                  onClick={toggleMute}
                  variant="outline"
                  className={`flex items-center gap-2 ${
                    transcript.isMuted
                      ? "border-red-500 text-red-400 hover:bg-red-500/10"
                      : "border-blue-500 text-blue-400 hover:bg-blue-500/10"
                  }`}
                >
                  {transcript.isMuted ? (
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

              {/* Stats */}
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

        {/* Right Sidebar - All Panels (REFACTORED) */}
        <RightSidebar
          parsedBrief={brief.parsedBrief}
          completedItems={brief.completedItems}
          onMarkComplete={brief.markItemComplete}
          transcriptMessages={transcript.messages}
          localUserId="You"
          remoteUserId={peerConnection.remotePeerId || "Other"}
          actionItemExtraction={actionItemExtraction.result}
          isExtractingActions={actionItemExtraction.isExtracting}
          recommendedAgents={recommendedAgents}
          userId={peerConnection.myPeerId}
          detectedPeople={detectedPeople}
          expectedParticipants={meetingAttendance.quickAddOptions}
          onNamePerson={handleNamePerson}
          onDismissPerson={handleDismissPerson}
          onDismissAll={handleDismissAll}
          cameraActive={camera.isCameraActive}
          videoRef={remoteVideoRef}
          recognizedPeople={localFaceDetection.recognitionResults}
          panels={panels}
        />
      </div>

      {/* Hidden audio element for remote audio */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Settings Panel */}
      {showSettings && (
        <SettingsPanel
          settings={settings}
          onSettingsChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
          onReset={handleSettingsReset}
        />
      )}

      {/* Pre-Meeting Brief Modal */}
      <PreMeetingBriefModal
        isOpen={brief.showPreMeetingBrief}
        onClose={handleSkipBrief}
        onComplete={handleBriefComplete}
        isRecording={preMeetingBrief.isRecording}
        onStartRecording={preMeetingBrief.startRecording}
        onStopRecording={preMeetingBrief.stopRecording}
        liveTranscript={preMeetingBrief.liveTranscript}
        recordingStatus={preMeetingBrief.status}
        onParseTranscript={preMeetingBrief.parseTranscriptForAutoFill}
      />

      {/* Meeting Summary Modal */}
      <MeetingSummaryModal
        isOpen={showSummaryModal}
        onClose={() => {
          setShowSummaryModal(false);
          meeting.reset();
        }}
        meetingId={meeting.meetingId}
        participants={[
          peerConnection.myPeerId,
          peerConnection.remotePeerId,
        ].filter(Boolean)}
        durationSeconds={
          meeting.callStartTime
            ? Math.floor((Date.now() - meeting.callStartTime) / 1000)
            : 0
        }
        actionItems={actionItemExtraction.result?.actionItems ?? []}
        decisions={actionItemExtraction.result?.decisions ?? []}
        onExportText={() => {
          meetingIntelligence.exportAsText(
            actionItemExtraction.result?.actionItems ?? [],
            actionItemExtraction.result?.decisions ?? [],
            meeting.meetingId,
            sidebarParticipants,
          );
        }}
        onExportEmail={() => {
          meetingIntelligence.emailSummary(
            actionItemExtraction.result?.actionItems ?? [],
            actionItemExtraction.result?.decisions ?? [],
            meeting.meetingId,
            sidebarParticipants,
          );
        }}
        onCopy={() =>
          meetingIntelligence.copySummaryToClipboard(
            actionItemExtraction.result?.actionItems ?? [],
            actionItemExtraction.result?.decisions ?? [],
            meeting.meetingId,
            sidebarParticipants,
          )
        }
      />
    </div>
  );
}
