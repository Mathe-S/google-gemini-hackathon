import { useEffect, useRef, useCallback, useState } from "react";
import Peer, { type DataConnection } from "peerjs";
import type { TranscriptMessage } from "~/components/camera/TranscriptPanel";

interface UseTranscriptSyncOptions {
  myPeerId: string;
  remotePeerId: string;
  isInCall: boolean;
  onReceiveTranscript: (message: TranscriptMessage) => void;
  peer?: Peer | null;
}

export function useTranscriptSync({
  myPeerId,
  remotePeerId,
  isInCall,
  onReceiveTranscript,
  peer,
}: UseTranscriptSyncOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const dataConnRef = useRef<DataConnection | null>(null);

  // Send transcript chunk to remote peer via PeerJS data channel
  const sendTranscript = useCallback(
    (text: string, isFinal: boolean = false) => {
      if (!dataConnRef.current || !dataConnRef.current.open) {
        console.warn("[TranscriptSync] Data connection not open");
        return;
      }

      const message = {
        type: "transcript_chunk",
        userId: myPeerId,
        text,
        timestamp: Date.now(),
        isFinal,
      };

      try {
        dataConnRef.current.send(message);
        console.log("[TranscriptSync] Sent transcript chunk:", text.substring(0, 30));
      } catch (err) {
        console.error("[TranscriptSync] Error sending transcript:", err);
      }
    },
    [myPeerId],
  );

  // Set up PeerJS data connection for transcript sync
  useEffect(() => {
    if (!peer || !isInCall || !remotePeerId) {
      return;
    }

    // Establish data connection
    if (!dataConnRef.current) {
      console.log("[TranscriptSync] Establishing data connection to:", remotePeerId);
      const conn = peer.connect(remotePeerId, { reliable: true });

      conn.on("open", () => {
        console.log("[TranscriptSync] Data connection opened");
        setIsConnected(true);
        dataConnRef.current = conn;
      });

      conn.on("data", (data) => {
        try {
          const message = data as { type: string; userId: string; text: string; timestamp: number; isFinal: boolean };
          if (message.type === "transcript_chunk") {
            console.log("[TranscriptSync] Received transcript:", message.text.substring(0, 30));
            onReceiveTranscript({
              userId: message.userId,
              text: message.text,
              timestamp: message.timestamp,
              isLocal: false,
              isFinal: message.isFinal,
            });
          }
        } catch (err) {
          console.error("[TranscriptSync] Error processing data:", err);
        }
      });

      conn.on("close", () => {
        console.log("[TranscriptSync] Data connection closed");
        setIsConnected(false);
        dataConnRef.current = null;
      });

      conn.on("error", (err) => {
        console.error("[TranscriptSync] Data connection error:", err);
        setIsConnected(false);
      });
    }

    // Also listen for incoming data connections
    const handleConnection = (conn: DataConnection) => {
      console.log("[TranscriptSync] Incoming data connection from:", conn.peer);
      
      conn.on("open", () => {
        console.log("[TranscriptSync] Incoming connection opened");
        setIsConnected(true);
        dataConnRef.current = conn;
      });

      conn.on("data", (data) => {
        try {
          const message = data as { type: string; userId: string; text: string; timestamp: number; isFinal: boolean };
          if (message.type === "transcript_chunk") {
            console.log("[TranscriptSync] Received transcript:", message.text.substring(0, 30));
            onReceiveTranscript({
              userId: message.userId,
              text: message.text,
              timestamp: message.timestamp,
              isLocal: false,
              isFinal: message.isFinal,
            });
          }
        } catch (err) {
          console.error("[TranscriptSync] Error processing data:", err);
        }
      });

      conn.on("close", () => {
        console.log("[TranscriptSync] Incoming connection closed");
        setIsConnected(false);
        dataConnRef.current = null;
      });
    };

    if (peer) {
      peer.on("connection", handleConnection);
    }

    return () => {
      if (dataConnRef.current) {
        dataConnRef.current.close();
        dataConnRef.current = null;
      }
      setIsConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peer, isInCall, remotePeerId]); // onReceiveTranscript is stable, excluded to prevent infinite loop

  return {
    isConnected,
    sendTranscript,
  };
}
