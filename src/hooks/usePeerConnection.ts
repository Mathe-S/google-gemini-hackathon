import { useEffect, useState, useCallback } from "react";
import Peer, { type MediaConnection } from "peerjs";
import { toast } from "sonner";

interface UsePeerConnectionOptions {
  stream: MediaStream | null;
  remoteVideoRef: React.RefObject<HTMLVideoElement | null>;
  remoteAudioRef?: React.RefObject<HTMLAudioElement | null>;
}

export function usePeerConnection({
  stream,
  remoteVideoRef,
  remoteAudioRef,
}: UsePeerConnectionOptions) {
  const [peer, setPeer] = useState<Peer | null>(null);
  const [myPeerId, setMyPeerId] = useState<string>("");
  const [remotePeerId, setRemotePeerId] = useState<string>("");
  const [peerConnectionState, setPeerConnectionState] =
    useState<string>("disconnected");
  const [call, setCall] = useState<MediaConnection | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isInCall, setIsInCall] = useState(false);

  // Initialize PeerJS
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlPeerId = urlParams.get("id");
    const peerId =
      urlPeerId ?? `user-${Math.random().toString(36).substring(2, 9)}`;

    // Set peer ID immediately so UI shows it right away
    setMyPeerId(peerId);
    setPeerConnectionState("connecting");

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

      console.log("[P2P] Answering call with local stream", {
        streamId: stream.id,
        videoTracks: stream.getVideoTracks().length,
        audioTracks: stream.getAudioTracks().length,
        videoEnabled: stream.getVideoTracks()[0]?.enabled,
        audioEnabled: stream.getAudioTracks()[0]?.enabled,
      });

      incomingCall.answer(stream);
      setCall(incomingCall);
      setIsInCall(true);
      setPeerConnectionState("connecting");
      toast.success("Incoming call - connecting...");

      incomingCall.on("stream", (remoteStream) => {
        console.log("[P2P] Received remote stream", {
          id: remoteStream.id,
          active: remoteStream.active,
          videoTracks: remoteStream.getVideoTracks().length,
          audioTracks: remoteStream.getAudioTracks().length,
        });
        setRemoteStream(remoteStream);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
          console.log("[P2P] Set srcObject on remote video element");
          // Explicitly play the video to ensure it starts
          remoteVideoRef.current.play().catch((err) => {
            console.error("[P2P] Error playing remote video:", err);
            toast.error(
              "Remote video autoplay blocked. Click the video to play.",
            );
          });
        }
        // Set up audio element for remote audio playback
        if (remoteAudioRef?.current) {
          remoteAudioRef.current.srcObject = remoteStream;
          console.log("[P2P] Set srcObject on remote audio element");
          remoteAudioRef.current.play().catch((err) => {
            console.error("[P2P] Error playing remote audio:", err);
          });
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
  }, [stream, remoteVideoRef]);

  const copyPeerId = useCallback(() => {
    void navigator.clipboard.writeText(myPeerId);
    toast.success("Peer ID copied to clipboard!");
  }, [myPeerId]);

  const shareLink = useCallback(() => {
    const link = `${window.location.origin}/camera?id=${myPeerId}`;
    void navigator.clipboard.writeText(link);
    toast.success("Link copied! Share it with someone to video call.");
  }, [myPeerId]);

  const callPeer = useCallback(async () => {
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

    console.log("[P2P] Initiating call with local stream", {
      remotePeerId,
      streamId: stream.id,
      videoTracks: stream.getVideoTracks().length,
      audioTracks: stream.getAudioTracks().length,
      videoEnabled: stream.getVideoTracks()[0]?.enabled,
      audioEnabled: stream.getAudioTracks()[0]?.enabled,
    });

    try {
      const outgoingCall = peer.call(remotePeerId, stream);
      setCall(outgoingCall);
      setIsInCall(true);

      outgoingCall.on("stream", (remoteStream) => {
        console.log("[P2P] Received remote stream", {
          id: remoteStream.id,
          active: remoteStream.active,
          videoTracks: remoteStream.getVideoTracks().length,
          audioTracks: remoteStream.getAudioTracks().length,
        });
        setRemoteStream(remoteStream);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
          console.log("[P2P] Set srcObject on remote video element");
          // Explicitly play the video to ensure it starts
          remoteVideoRef.current.play().catch((err) => {
            console.error("[P2P] Error playing remote video:", err);
            toast.error(
              "Remote video autoplay blocked. Click the video to play.",
            );
          });
        }
        // Set up audio element for remote audio playback
        if (remoteAudioRef?.current) {
          remoteAudioRef.current.srcObject = remoteStream;
          console.log("[P2P] Set srcObject on remote audio element");
          remoteAudioRef.current.play().catch((err) => {
            console.error("[P2P] Error playing remote audio:", err);
          });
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
  }, [peer, remotePeerId, stream, remoteVideoRef]);

  const endCall = useCallback(() => {
    if (call) {
      call.close();
      setCall(null);
    }
    setRemoteStream(null);
    setIsInCall(false);
    setPeerConnectionState("ready");
    setRemotePeerId("");
    toast.info("Call ended");
  }, [call]);

  return {
    peer,
    myPeerId,
    remotePeerId,
    setRemotePeerId,
    peerConnectionState,
    isInCall,
    remoteStream,
    copyPeerId,
    shareLink,
    callPeer,
    endCall,
  };
}
