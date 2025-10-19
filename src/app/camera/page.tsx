"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Peer, { type MediaConnection } from "peerjs";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { toast } from "sonner";
import { Users, Settings, Share2, Copy } from "lucide-react";
import {
  loadFaceDetectionModels,
  drawPersonInfoCards,
  type PersonInfo,
} from "~/lib/face-detection";
import {
  recognizeAndProcessFaces,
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

  // Remote video refs for face recognition
  const remoteCanvasRef = useRef<HTMLCanvasElement>(null);
  const remoteDetectionIntervalRef = useRef<NodeJS.Timeout | undefined>(
    undefined,
  );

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

  // Remote video face detection state
  const [remoteRecognitionResults, setRemoteRecognitionResults] = useState<
    RecognitionResult[]
  >([]);
  const [isRemoteDetecting, setIsRemoteDetecting] = useState(false);

  // Recognition toggles
  const [localRecognitionEnabled, setLocalRecognitionEnabled] = useState(true);
  const [remoteRecognitionEnabled, setRemoteRecognitionEnabled] =
    useState(true);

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

  // P2P Video Meeting state
  const [peer, setPeer] = useState<Peer | null>(null);
  const [myPeerId, setMyPeerId] = useState<string>("");
  const [remotePeerId, setRemotePeerId] = useState<string>("");
  const [peerConnectionState, setPeerConnectionState] =
    useState<string>("disconnected");
  const [call, setCall] = useState<MediaConnection | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isInCall, setIsInCall] = useState(false);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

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

  // Initialize PeerJS for video calling
  useEffect(() => {
    // Generate a random peer ID or use existing one from URL
    const urlParams = new URLSearchParams(window.location.search);
    const urlPeerId = urlParams.get("id");
    const peerId =
      urlPeerId ?? `user-${Math.random().toString(36).substring(2, 9)}`;

    const newPeer = new Peer(peerId, {
      host: "0.peerjs.com",
      port: 443,
      path: "/",
      secure: true,
    });

    newPeer.on("open", (id) => {
      setMyPeerId(id);
      setPeerConnectionState("ready");
      console.log("[P2P] My peer ID is: " + id);

      // Update URL with peer ID
      window.history.replaceState({}, "", `?id=${id}`);
    });

    newPeer.on("error", (err) => {
      console.error("[P2P] PeerJS error:", err);
      setPeerConnectionState("error");
      toast.error("P2P connection error");
    });

    // Handle incoming calls
    newPeer.on("call", (incomingCall) => {
      console.log("[P2P] Receiving call...");

      if (!stream) {
        toast.error("Camera not ready to receive calls");
        incomingCall.close();
        return;
      }

      // Auto-answer with current camera stream
      incomingCall.answer(stream);
      setCall(incomingCall);
      setIsInCall(true);
      setPeerConnectionState("connecting");
      toast.success("Incoming call - connecting...");

      // Listen for remote stream
      incomingCall.on("stream", (remoteStream) => {
        console.log("[P2P] Received remote stream");
        setRemoteStream(remoteStream);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        setPeerConnectionState("connected");
        toast.success("Call connected!");
      });

      incomingCall.on("close", () => {
        console.log("[P2P] Call closed");
        setPeerConnectionState("ready");
        setRemoteStream(null);
        setIsInCall(false);
        setCall(null);
        toast.info("Call ended");
      });

      incomingCall.on("error", (err) => {
        console.error("[P2P] Call error:", err);
        setPeerConnectionState("error");
        toast.error("Call failed");
      });
    });

    setPeer(newPeer);

    return () => {
      newPeer.destroy();
    };
  }, [stream]);

  // Update canvas size to match local video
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

  // Update canvas size to match remote video
  useEffect(() => {
    if (remoteVideoRef.current && remoteCanvasRef.current) {
      const updateRemoteCanvasSize = () => {
        const video = remoteVideoRef.current;
        const canvas = remoteCanvasRef.current;
        if (video && canvas) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
      };

      const video = remoteVideoRef.current;
      video.addEventListener("loadedmetadata", updateRemoteCanvasSize);
      return () =>
        video.removeEventListener("loadedmetadata", updateRemoteCanvasSize);
    }
  }, [remoteStream]);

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
    if (!modelsLoaded || !videoRef.current || !localRecognitionEnabled) {
      console.warn(
        "[Camera] Cannot start detection: models not loaded, video not ready, or disabled",
      );
      return;
    }

    setIsDetecting(true);
    console.log("[Camera] Starting local face detection");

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
    if (!localRecognitionEnabled) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || video.readyState !== 4) {
      return;
    }

    try {
      // Recognize faces in the video frame with improved settings
      const results = await recognizeAndProcessFaces(video, {
        detectionMinConfidence: 0.65, // Increased for better quality
        matchThreshold: settings.matchThreshold,
        maxFaces: 10,
        enablePreprocessing: true, // Enable automatic preprocessing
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
            name: r.isUnknown ? "Unknown" : r.person!.name,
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
      console.error("[Camera] Error during local face detection:", err);
    }
  };

  // Remote video face detection functions
  const startRemoteFaceDetection = () => {
    if (
      !modelsLoaded ||
      !remoteVideoRef.current ||
      !remoteRecognitionEnabled ||
      !remoteStream
    ) {
      console.warn(
        "[Camera] Cannot start remote detection: models not loaded, video not ready, or disabled",
      );
      return;
    }

    setIsRemoteDetecting(true);
    console.log("[Camera] Starting remote face detection");

    // Start with a staggered delay (500ms after local) for performance
    setTimeout(() => {
      remoteDetectionIntervalRef.current = setInterval(() => {
        void detectAndRecognizeRemoteFaces();
      }, settings.detectionInterval * 1.5); // Slightly slower rate for remote
    }, 500);
  };

  const stopRemoteFaceDetection = () => {
    setIsRemoteDetecting(false);
    if (remoteDetectionIntervalRef.current) {
      clearInterval(remoteDetectionIntervalRef.current);
    }
    setRemoteRecognitionResults([]);

    // Clear canvas
    if (remoteCanvasRef.current) {
      const ctx = remoteCanvasRef.current.getContext("2d");
      if (ctx) {
        ctx.clearRect(
          0,
          0,
          remoteCanvasRef.current.width,
          remoteCanvasRef.current.height,
        );
      }
    }
  };

  const detectAndRecognizeRemoteFaces = async () => {
    if (!remoteRecognitionEnabled) return;

    const video = remoteVideoRef.current;
    const canvas = remoteCanvasRef.current;

    if (!video || !canvas || video.readyState !== 4) {
      return;
    }

    try {
      // Recognize faces in the remote video frame with improved settings
      const results = await recognizeAndProcessFaces(video, {
        detectionMinConfidence: 0.65, // Increased for better quality
        matchThreshold: settings.matchThreshold,
        maxFaces: 10,
        enablePreprocessing: true, // Enable automatic preprocessing
      });

      setRemoteRecognitionResults(results);

      // Update database stats periodically (less frequently than local)
      if (Math.random() < 0.05) {
        // 5% of the time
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
            name: r.isUnknown ? "Unknown" : r.person!.name,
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
      console.error("[Camera] Error during remote face detection:", err);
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
      setCaptureProgress({ current: 0, total: 8, status: "capturing" }); // Updated to 8

      console.log("[Camera] Starting capture for:", name);

      // Capture multiple face samples with improved quality settings
      const result = await capturePersonSamples(
        videoRef.current,
        name,
        {
          captureCount: 8, // Increased from 5 for better quality
          intervalMs: 700, // Slightly longer interval
          minConfidence: 0.65, // Increased for better quality
          minQualityScore: 60, // Minimum quality threshold
          enablePreprocessing: true, // Enable preprocessing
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

  // Manage local face detection based on toggle
  useEffect(() => {
    if (
      localRecognitionEnabled &&
      modelsLoaded &&
      isCameraActive &&
      !isDetecting
    ) {
      startFaceDetection();
    } else if (!localRecognitionEnabled && isDetecting) {
      stopFaceDetection();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localRecognitionEnabled, modelsLoaded, isCameraActive]);

  // Manage remote face detection based on toggle and stream availability
  useEffect(() => {
    if (
      remoteRecognitionEnabled &&
      modelsLoaded &&
      remoteStream &&
      !isRemoteDetecting
    ) {
      // Wait a bit for video element to be ready
      setTimeout(() => {
        startRemoteFaceDetection();
      }, 1000);
    } else if (
      (!remoteRecognitionEnabled || !remoteStream) &&
      isRemoteDetecting
    ) {
      stopRemoteFaceDetection();
    }

    // Cleanup when remote stream ends
    return () => {
      if (!remoteStream && isRemoteDetecting) {
        stopRemoteFaceDetection();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteRecognitionEnabled, modelsLoaded, remoteStream]);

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
      stopRemoteFaceDetection();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelsLoaded]);

  // P2P helper functions
  const copyPeerId = () => {
    void navigator.clipboard.writeText(myPeerId);
    toast.success("Peer ID copied to clipboard!");
  };

  const shareLink = () => {
    const link = `${window.location.origin}/camera?id=${myPeerId}`;
    void navigator.clipboard.writeText(link);
    toast.success("Link copied! Share it with someone to video call.");
  };

  const callPeer = async () => {
    if (!peer || !remotePeerId) {
      toast.error("Please enter a peer ID to call");
      return;
    }

    if (!stream) {
      toast.error("Camera must be active to make calls");
      return;
    }

    setPeerConnectionState("connecting");
    toast.info("Calling...");

    try {
      const outgoingCall = peer.call(remotePeerId, stream);
      setCall(outgoingCall);
      setIsInCall(true);

      outgoingCall.on("stream", (remoteStream) => {
        console.log("[P2P] Received remote stream");
        setRemoteStream(remoteStream);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        setPeerConnectionState("connected");
        toast.success("Call connected!");
      });

      outgoingCall.on("close", () => {
        console.log("[P2P] Call closed");
        setPeerConnectionState("ready");
        setRemoteStream(null);
        setIsInCall(false);
        setCall(null);
        toast.info("Call ended");
      });

      outgoingCall.on("error", (err) => {
        console.error("[P2P] Call error:", err);
        setPeerConnectionState("error");
        setIsInCall(false);
        setCall(null);
        toast.error(`Call failed: ${err.type}. Check the peer ID.`);
      });
    } catch (error) {
      console.error("[P2P] Error calling peer:", error);
      setPeerConnectionState("ready");
      setIsInCall(false);
      toast.error("Failed to initiate call");
    }
  };

  const endCall = () => {
    if (call) {
      call.close();
      setCall(null);
    }
    setRemoteStream(null);
    setIsInCall(false);
    setPeerConnectionState("ready");
    setRemotePeerId("");
    toast.info("Call ended");
  };

  const stats = getRecognitionStats(recognitionResults);
  const remoteStats = getRecognitionStats(remoteRecognitionResults);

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

        {/* P2P Video Meeting Info */}
        {myPeerId && (
          <Card className="w-full max-w-4xl p-4">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Your Video Call ID:
                    </p>
                    <span
                      className={`text-xs ${
                        peerConnectionState === "connected"
                          ? "text-green-600 dark:text-green-400"
                          : peerConnectionState === "connecting"
                            ? "text-yellow-600 dark:text-yellow-400"
                            : peerConnectionState === "ready"
                              ? "text-green-600 dark:text-green-400"
                              : "text-gray-500"
                      }`}
                    >
                      {peerConnectionState === "connected"
                        ? "● In Call"
                        : peerConnectionState === "connecting"
                          ? "○ Connecting..."
                          : peerConnectionState === "ready"
                            ? "● Ready"
                            : "○ Not Ready"}
                    </span>
                  </div>
                  <code className="font-mono text-lg text-cyan-600 dark:text-cyan-400">
                    {myPeerId}
                  </code>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={copyPeerId}
                    size="sm"
                    variant="outline"
                    className="gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copy ID
                  </Button>
                  <Button
                    onClick={shareLink}
                    size="sm"
                    className="gap-2 bg-purple-600 hover:bg-purple-700"
                  >
                    <Share2 className="h-4 w-4" />
                    Share Link
                  </Button>
                </div>
              </div>

              {/* Call controls */}
              {!isInCall ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={remotePeerId}
                    onChange={(e) => setRemotePeerId(e.target.value)}
                    placeholder="Enter peer ID to call (e.g., user-abc1234)"
                    className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        void callPeer();
                      }
                    }}
                  />
                  <Button
                    onClick={() => void callPeer()}
                    disabled={!remotePeerId || !isCameraActive}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    📞 Call
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-md bg-green-100 p-3 dark:bg-green-900">
                  <span className="text-sm font-medium text-green-800 dark:text-green-200">
                    Call Active
                  </span>
                  <Button onClick={endCall} size="sm" variant="destructive">
                    📵 End Call
                  </Button>
                </div>
              )}

              <p className="text-xs text-gray-500 dark:text-gray-400">
                {!isInCall
                  ? "Share your ID or link, or enter someone's ID to call them directly."
                  : "You are currently in a video call. The remote video will appear below."}
              </p>
            </div>
          </Card>
        )}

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

            {/* Video Grid - Camera and Remote */}
            <div
              className={`grid gap-4 ${isInCall && remoteStream ? "md:grid-cols-2" : "grid-cols-1"}`}
            >
              {/* Camera and overlay container */}
              <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gray-900">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                {settings.showOverlay && localRecognitionEnabled && (
                  <canvas
                    ref={canvasRef}
                    className="pointer-events-none absolute top-0 left-0 h-full w-full"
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
                <div className="absolute bottom-2 left-2 flex items-center gap-2">
                  <span className="rounded-md bg-black/50 px-2 py-1 text-xs text-white">
                    You
                  </span>
                  {localRecognitionEnabled && isDetecting && (
                    <span className="rounded-md bg-green-500/70 px-2 py-1 text-xs text-white">
                      🔍 Recognizing
                    </span>
                  )}
                </div>
                {/* Local Recognition Toggle */}
                <div className="absolute top-2 right-2">
                  <Button
                    size="sm"
                    variant={localRecognitionEnabled ? "default" : "outline"}
                    onClick={() =>
                      setLocalRecognitionEnabled(!localRecognitionEnabled)
                    }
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
                    className="h-full w-full object-cover"
                  />
                  {settings.showOverlay &&
                    remoteRecognitionEnabled &&
                    remoteStream && (
                      <canvas
                        ref={remoteCanvasRef}
                        className="pointer-events-none absolute top-0 left-0 h-full w-full"
                      />
                    )}
                  {!remoteStream && (
                    <div className="absolute inset-0 flex items-center justify-center text-white">
                      <p>Waiting for remote stream...</p>
                    </div>
                  )}
                  <div className="absolute bottom-2 left-2 flex items-center gap-2">
                    <span className="rounded-md bg-black/50 px-2 py-1 text-xs text-white">
                      Remote
                    </span>
                    {remoteRecognitionEnabled && isRemoteDetecting && (
                      <span className="rounded-md bg-green-500/70 px-2 py-1 text-xs text-white">
                        🔍 Recognizing
                      </span>
                    )}
                  </div>
                  {/* Remote Recognition Toggle */}
                  {remoteStream && (
                    <div className="absolute top-2 right-2">
                      <Button
                        size="sm"
                        variant={
                          remoteRecognitionEnabled ? "default" : "outline"
                        }
                        onClick={() =>
                          setRemoteRecognitionEnabled(!remoteRecognitionEnabled)
                        }
                        className="bg-black/50 backdrop-blur-sm"
                      >
                        {remoteRecognitionEnabled ? "🔍 On" : "🔍 Off"}
                      </Button>
                    </div>
                  )}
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
              <div className="grid gap-4 md:grid-cols-2">
                {/* Local Camera Stats */}
                <div className="space-y-2 rounded-lg bg-gray-100 p-4 text-sm dark:bg-gray-800">
                  <h4 className="mb-2 font-semibold text-blue-600 dark:text-blue-400">
                    Local Camera
                  </h4>
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Detection Status:</span>
                    <span
                      className={
                        isDetecting ? "text-green-600" : "text-gray-600"
                      }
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
                </div>

                {/* Remote Camera Stats */}
                {isInCall && remoteStream && (
                  <div className="space-y-2 rounded-lg bg-gray-100 p-4 text-sm dark:bg-gray-800">
                    <h4 className="mb-2 font-semibold text-purple-600 dark:text-purple-400">
                      Remote Camera
                    </h4>
                    <div className="flex items-center justify-between">
                      <span className="font-medium">Detection Status:</span>
                      <span
                        className={
                          isRemoteDetecting ? "text-green-600" : "text-gray-600"
                        }
                      >
                        {isRemoteDetecting ? "● Active" : "○ Inactive"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-medium">Faces Detected:</span>
                      <span>{remoteStats.totalFaces}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-medium">Known Faces:</span>
                      <span className="text-green-600">
                        {remoteStats.knownFaces}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-medium">Unknown Faces:</span>
                      <span className="text-red-600">
                        {remoteStats.unknownFaces}
                      </span>
                    </div>
                  </div>
                )}

                {/* Database Stats - Full Width */}
                <div
                  className={`space-y-2 rounded-lg bg-blue-50 p-4 text-sm dark:bg-blue-900/20 ${isInCall && remoteStream ? "md:col-span-2" : ""}`}
                >
                  <h4 className="mb-2 font-semibold text-blue-700 dark:text-blue-300">
                    Database
                  </h4>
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
