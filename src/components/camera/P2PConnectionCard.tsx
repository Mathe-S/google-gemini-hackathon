import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Copy, Share2 } from "lucide-react";

interface P2PConnectionCardProps {
  myPeerId: string;
  peerConnectionState: string;
  isInCall: boolean;
  remotePeerId: string;
  onRemotePeerIdChange: (value: string) => void;
  onCopyPeerId: () => void;
  onShareLink: () => void;
  onCallPeer: () => void;
  onEndCall: () => void;
  isCameraActive: boolean;
  onSetBrief?: () => void;
  hasBrief?: boolean;
}

export function P2PConnectionCard({
  myPeerId,
  peerConnectionState,
  isInCall,
  remotePeerId,
  onRemotePeerIdChange,
  onCopyPeerId,
  onShareLink,
  onCallPeer,
  onEndCall,
  isCameraActive,
  onSetBrief,
  hasBrief,
}: P2PConnectionCardProps) {
  return (
    <Card className="w-full max-w-4xl p-4">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-gray-700">
                Your Video Call ID:
              </p>
              <span
                className={`text-xs ${
                  peerConnectionState === "connected"
                    ? "text-green-600"
                    : peerConnectionState === "connecting"
                      ? "text-yellow-600"
                      : peerConnectionState === "ready"
                        ? "text-green-600"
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
            <code className="font-mono text-lg text-cyan-600">
              {myPeerId || "Initializing..."}
            </code>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={onCopyPeerId}
              size="sm"
              variant="outline"
              className="gap-2"
            >
              <Copy className="h-4 w-4" />
              Copy ID
            </Button>
            <Button
              onClick={onShareLink}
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
          <>
            {/* Set Brief Button */}
            {onSetBrief && (
              <div className="flex gap-2">
                <Button
                  onClick={onSetBrief}
                  variant="outline"
                  className={hasBrief ? "border-green-500 text-green-700" : ""}
                >
                  {hasBrief ? "✓ Brief Set" : "🎯 Set Brief"}
                </Button>
                {hasBrief && (
                  <p className="text-xs text-green-600 flex items-center">
                    Meeting brief configured
                  </p>
                )}
              </div>
            )}
            
            {/* Start Meeting / Call Section */}
            <div className="flex gap-2">
              <input
                type="text"
                value={remotePeerId}
                onChange={(e) => onRemotePeerIdChange(e.target.value)}
                placeholder="Enter peer ID to call"
                className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    onCallPeer();
                  }
                }}
              />
              <Button
                onClick={onCallPeer}
                disabled={!remotePeerId || !isCameraActive}
                className="bg-blue-600 hover:bg-blue-700"
              >
                🚀 Start Meeting
              </Button>
              <Button
                onClick={onCallPeer}
                disabled={!remotePeerId || !isCameraActive}
                className="bg-green-600 hover:bg-green-700"
              >
                📞 Call
              </Button>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between rounded-md bg-green-100 p-3">
            <span className="text-sm font-medium text-green-800">
              Call Active
            </span>
            <Button onClick={onEndCall} size="sm" variant="destructive">
              📵 End Call
            </Button>
          </div>
        )}

        <p className="text-xs text-gray-500">
          {!isInCall
            ? "Share your ID or link, or enter someone's ID to call them directly."
            : "You are currently in a video call. The remote video will appear below."}
        </p>
      </div>
    </Card>
  );
}
