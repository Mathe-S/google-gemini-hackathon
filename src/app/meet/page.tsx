"use client";

import React, { useEffect, useRef, useState } from "react";
import Peer, { type MediaConnection } from "peerjs";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Card } from "~/components/ui/card";
import { Label } from "~/components/ui/label";

export default function VideoMeetPage() {
  const [peer, setPeer] = useState<Peer | null>(null);
  const [myPeerId, setMyPeerId] = useState<string>("");
  const [remotePeerId, setRemotePeerId] = useState<string>("");
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [call, setCall] = useState<MediaConnection | null>(null);
  const [connectionState, setConnectionState] =
    useState<string>("disconnected");
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [error, setError] = useState<string>("");

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  // Initialize PeerJS and get local stream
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
      setConnectionState("ready");
      console.log("My peer ID is: " + id);

      // Update URL with peer ID
      window.history.replaceState({}, "", `?id=${id}`);
    });

    newPeer.on("error", (err) => {
      console.error("PeerJS error:", err);
      setError(`Connection error: ${err.type}`);
    });

    // Handle incoming calls
    newPeer.on("call", (incomingCall) => {
      console.log("Receiving call...");
      setConnectionState("connecting");

      // Get local stream before answering
      navigator.mediaDevices
        .getUserMedia({ video: true, audio: true })
        .then((stream) => {
          setLocalStream(stream);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }

          // Answer the call with local stream
          incomingCall.answer(stream);
          setCall(incomingCall);

          // Listen for remote stream
          incomingCall.on("stream", (remoteStream) => {
            console.log("Received remote stream");
            setRemoteStream(remoteStream);
            if (remoteVideoRef.current) {
              remoteVideoRef.current.srcObject = remoteStream;
            }
            setConnectionState("connected");
          });

          incomingCall.on("close", () => {
            setConnectionState("disconnected");
            setRemoteStream(null);
          });

          incomingCall.on("error", (err) => {
            console.error("Call error:", err);
            setError("Call failed");
            setConnectionState("error");
          });
        })
        .catch((err) => {
          console.error("Error accessing media devices:", err);
          setError("Could not access camera/microphone");
          incomingCall.close();
        });
    });

    setPeer(newPeer);

    return () => {
      newPeer.destroy();
    };
  }, []);

  // Start local stream
  const startLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      setLocalStream(stream);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setError("");
    } catch (err) {
      console.error("Error accessing media devices:", err);
      setError("Could not access camera/microphone. Please grant permissions.");
    }
  };

  // Call a peer
  const callPeer = async () => {
    if (!peer || !remotePeerId) {
      setError("Please enter a peer ID to call");
      return;
    }

    if (!localStream) {
      await startLocalStream();
    }

    setConnectionState("connecting");
    setError("");

    // Wait a bit for stream to be ready
    await new Promise((resolve) => setTimeout(resolve, 500));

    const currentStream =
      localStream ?? (localVideoRef.current?.srcObject as MediaStream);

    if (!currentStream) {
      setError("Camera not ready, please try again");
      setConnectionState("ready");
      return;
    }

    const outgoingCall = peer.call(remotePeerId, currentStream);
    setCall(outgoingCall);

    outgoingCall.on("stream", (remoteStream) => {
      console.log("Received remote stream");
      setRemoteStream(remoteStream);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
      setConnectionState("connected");
    });

    outgoingCall.on("close", () => {
      setConnectionState("disconnected");
      setRemoteStream(null);
    });

    outgoingCall.on("error", (err) => {
      console.error("Call error:", err);
      setError(`Call failed: ${err.type}. Make sure the peer ID is correct.`);
      setConnectionState("error");
    });
  };

  // Toggle mute
  const toggleMute = () => {
    if (localStream) {
      localStream.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  };

  // Toggle video
  const toggleVideo = () => {
    if (localStream) {
      localStream.getVideoTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsVideoOff(!isVideoOff);
    }
  };

  // End call
  const endCall = () => {
    if (call) {
      call.close();
      setCall(null);
    }
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
      setLocalStream(null);
    }
    if (remoteStream) {
      setRemoteStream(null);
    }
    setConnectionState("ready");
    setRemotePeerId("");
  };

  // Copy to clipboard
  const copyToClipboard = (text: string) => {
    void navigator.clipboard.writeText(text);
    alert("Copied to clipboard!");
  };

  // Share link
  const shareLink = () => {
    const link = `${window.location.origin}/meet?id=${myPeerId}`;
    void navigator.clipboard.writeText(link);
    alert("Link copied! Share it with the person you want to call.");
  };

  const getStatusColor = () => {
    switch (connectionState) {
      case "connected":
        return "text-green-400";
      case "connecting":
        return "text-yellow-400";
      case "error":
        return "text-red-400";
      default:
        return "text-gray-400";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900 p-4">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 text-center">
          <h1 className="text-4xl font-bold text-white">
            🎥 Simple Video Meeting
          </h1>
          <p className="mt-2 text-gray-300">
            Status:{" "}
            <span className={`font-semibold ${getStatusColor()}`}>
              {connectionState}
            </span>
          </p>
          {myPeerId && (
            <div className="mt-4 rounded-lg bg-gray-800/50 p-3">
              <p className="text-sm text-gray-400">Your ID:</p>
              <div className="flex items-center justify-center gap-2">
                <code className="font-mono text-lg text-cyan-400">
                  {myPeerId}
                </code>
                <Button
                  onClick={() => copyToClipboard(myPeerId)}
                  size="sm"
                  className="bg-cyan-600 hover:bg-cyan-700"
                >
                  Copy ID
                </Button>
                <Button
                  onClick={shareLink}
                  size="sm"
                  className="bg-purple-600 hover:bg-purple-700"
                >
                  Share Link
                </Button>
              </div>
            </div>
          )}
        </header>

        {error && (
          <div className="mb-4 rounded-lg bg-red-900/50 p-4 text-center text-red-300">
            {error}
          </div>
        )}

        {/* Video Grid */}
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Local Video */}
          <Card className="overflow-hidden bg-gray-800 p-4">
            <h3 className="mb-2 text-lg font-semibold text-white">You</h3>
            <div className="relative aspect-video overflow-hidden rounded-lg bg-gray-700">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {!localStream && (
                <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                  Camera Off
                </div>
              )}
            </div>
          </Card>

          {/* Remote Video */}
          <Card className="overflow-hidden bg-gray-800 p-4">
            <h3 className="mb-2 text-lg font-semibold text-white">Remote</h3>
            <div className="relative aspect-video overflow-hidden rounded-lg bg-gray-700">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="h-full w-full object-cover"
              />
              {!remoteStream && (
                <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                  {connectionState === "connected"
                    ? "Loading remote stream..."
                    : "Waiting for connection..."}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Controls */}
        <Card className="mb-6 bg-gray-800 p-6">
          <h3 className="mb-4 text-xl font-semibold text-white">Controls</h3>

          {connectionState === "ready" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="remotePeerId" className="text-gray-300">
                  Enter the ID of the person you want to call:
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="remotePeerId"
                    value={remotePeerId}
                    onChange={(e) => setRemotePeerId(e.target.value)}
                    placeholder="Enter peer ID (e.g., user-abc1234)"
                    className="bg-gray-700 text-white"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        void callPeer();
                      }
                    }}
                  />
                  <Button
                    onClick={() => void callPeer()}
                    disabled={!remotePeerId}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    📞 Call
                  </Button>
                </div>
              </div>

              {!localStream && (
                <Button
                  onClick={() => void startLocalStream()}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  🎥 Enable Camera
                </Button>
              )}
            </div>
          )}

          {(connectionState === "connecting" ||
            connectionState === "connected") && (
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={toggleMute}
                variant={isMuted ? "destructive" : "default"}
              >
                {isMuted ? "🔇 Unmute" : "🔊 Mute"}
              </Button>
              <Button
                onClick={toggleVideo}
                variant={isVideoOff ? "destructive" : "default"}
              >
                {isVideoOff ? "📹 Turn On Video" : "📹 Turn Off Video"}
              </Button>
              <Button onClick={endCall} variant="destructive">
                📵 End Call
              </Button>
            </div>
          )}
        </Card>

        {/* Instructions */}
        <Card className="bg-gray-800 p-6">
          <h3 className="mb-3 text-xl font-semibold text-white">
            How to Connect (It&apos;s Super Simple!)
          </h3>
          <div className="space-y-4 text-gray-300">
            <div>
              <p className="mb-2 font-semibold text-cyan-400">
                Option 1: Share Your Link (Easiest)
              </p>
              <ol className="ml-6 list-decimal space-y-1">
                <li>Click the &quot;Share Link&quot; button above</li>
                <li>
                  Send the link to the other person (via chat, email, etc.)
                </li>
                <li>They open the link in their browser</li>
                <li>They click &quot;Call&quot; and you&apos;re connected!</li>
              </ol>
            </div>

            <div>
              <p className="mb-2 font-semibold text-purple-400">
                Option 2: Use Peer IDs
              </p>
              <ol className="ml-6 list-decimal space-y-1">
                <li>Share your ID (shown above) with the other person</li>
                <li>Get their ID from them</li>
                <li>Enter their ID in the input field</li>
                <li>Click &quot;Call&quot; to connect</li>
              </ol>
            </div>

            <div className="mt-4 rounded-lg bg-blue-900/30 p-4">
              <p className="text-sm text-blue-300">
                💡 <strong>Tip:</strong> Both people can open this page at the
                same time. Once both have their IDs ready, either person can
                call the other!
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
