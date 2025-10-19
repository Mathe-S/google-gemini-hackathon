/**
 * Example React component for integrating Agent Recommendations into video meeting UI
 *
 * This can be added to your LiveKit video call page to display agent recommendations
 * in real-time as the conversation progresses.
 */

import { useState, useEffect, useCallback, useRef } from "react";

interface Agent {
  name: string;
  description: string;
  address?: string;
  rating?: number;
  relevance: string;
}

interface AgentRecommendation {
  topic_detected: string;
  agents_needed: boolean;
  confidence: number;
  recommended_agents: Agent[];
}

interface AgentRecommenderProps {
  /** Current meeting transcript (updated in real-time) */
  transcript: string;
  /** Whether to use WebSocket (true) or polling (false) */
  useWebSocket?: boolean;
  /** API endpoint base URL */
  apiUrl?: string;
  /** Update interval for polling mode (ms) */
  pollInterval?: number;
}

export function AgentRecommender({
  transcript,
  useWebSocket = false,
  apiUrl = "http://localhost:8001",
  pollInterval = 10000,
}: AgentRecommenderProps) {
  const [recommendation, setRecommendation] =
    useState<AgentRecommendation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookmarkedAgents, setBookmarkedAgents] = useState<Agent[]>([]);
  const [previousResults, setPreviousResults] = useState<Agent[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const lastTranscriptRef = useRef<string>("");

  // Analyze transcript via REST API
  const analyzeTranscript = useCallback(
    async (text: string) => {
      if (!text || text.length < 20) return; // Skip very short text
      if (text === lastTranscriptRef.current) return; // Skip if unchanged

      lastTranscriptRef.current = text;
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(`${apiUrl}/api/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: text,
            max_agents: 3,
          }),
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data: AgentRecommendation = await response.json();
        setRecommendation(data);
        // Cache the new results as previous results
        if (data.recommended_agents && data.recommended_agents.length > 0) {
          setPreviousResults(data.recommended_agents);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to get recommendations",
        );
        console.error("Agent recommender error:", err);
      } finally {
        setIsLoading(false);
      }
    },
    [apiUrl],
  );

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!useWebSocket) return;

    const ws = new WebSocket(
      `${apiUrl.replace("http", "ws")}/ws/transcription`,
    );
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("Agent recommender WebSocket connected");
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);

      if (message.type === "recommendation") {
        setRecommendation(message.data);
        setIsLoading(false);
      } else if (message.type === "error") {
        setError(message.message);
        setIsLoading(false);
      }
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
      setError("WebSocket connection failed");
    };

    ws.onclose = () => {
      console.log("Agent recommender WebSocket disconnected");
    };

    return () => {
      ws.close();
    };
  }, [useWebSocket, apiUrl]);

  // Send transcript chunks via WebSocket
  useEffect(() => {
    if (!useWebSocket || !wsRef.current || !transcript) return;
    if (transcript === lastTranscriptRef.current) return;

    lastTranscriptRef.current = transcript;

    if (wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          text: transcript,
          is_final: true,
        }),
      );
      setIsLoading(true);
    }
  }, [transcript, useWebSocket]);

  // Polling mode
  useEffect(() => {
    if (useWebSocket) return;

    const interval = setInterval(() => {
      if (transcript) {
        analyzeTranscript(transcript);
      }
    }, pollInterval);

    return () => clearInterval(interval);
  }, [transcript, useWebSocket, pollInterval, analyzeTranscript]);

  // Handle bookmark click
  const handleBookmark = useCallback((agent: Agent) => {
    setBookmarkedAgents((prev) => {
      // Check if already bookmarked
      const isAlreadyBookmarked = prev.some(
        (a) => a.address === agent.address && a.name === agent.name
      );
      if (isAlreadyBookmarked) {
        return prev;
      }
      return [...prev, agent];
    });
  }, []);

  // Get agents to display in priority order:
  // 1. Bookmarked agents
  // 2. Previous results
  // 3. New agents from current recommendation
  const displayAgents = (() => {
    if (bookmarkedAgents.length > 0) {
      return bookmarkedAgents;
    }
    if (previousResults.length > 0) {
      return previousResults;
    }
    return recommendation?.recommended_agents || [];
  })();

  // Determine which list we're showing
  const displaySource = (() => {
    if (bookmarkedAgents.length > 0) return "bookmarked";
    if (previousResults.length > 0) return "previous";
    return "current";
  })();

  // Show if we have any agents to display (bookmarked, previous, or new)
  if (displayAgents.length === 0) {
    return null;
  }

  return (
    <div className="fixed top-20 right-4 z-50 w-80 rounded-lg border border-emerald-500/30 bg-gradient-to-br from-emerald-900/90 to-slate-900/90 p-4 shadow-2xl backdrop-blur-sm">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-lg font-bold text-emerald-300">
          {displaySource === "bookmarked" ? "⭐ Bookmarked Agents" : "🤖 Recommended Agents"}
        </h3>
        {isLoading && (
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
        )}
      </div>

      {/* Status message */}
      {displaySource === "bookmarked" && (
        <p className="mb-3 text-xs text-slate-300">
          <span className="font-semibold">Showing:</span> Your bookmarked agents
        </p>
      )}
      {displaySource === "previous" && (
        <p className="mb-3 text-xs text-slate-300">
          <span className="font-semibold">Showing:</span> Previous recommendations
        </p>
      )}
      {displaySource === "current" && recommendation && (
        <p className="mb-3 text-xs text-slate-300">
          <span className="font-semibold">Detected need:</span>{" "}
          {recommendation.topic_detected}
        </p>
      )}

      {/* Error message */}
      {error && (
        <div className="mb-3 rounded bg-red-500/20 p-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Agent cards */}
      <div className="space-y-2">
        {displayAgents.map((agent, idx) => {
          const isBookmarked = bookmarkedAgents.some(
            (a) => a.address === agent.address && a.name === agent.name
          );
          return (
            <div
              key={idx}
              className="group rounded-lg border border-emerald-500/20 bg-slate-800/50 p-3 transition-all hover:border-emerald-500/50 hover:bg-slate-800/70"
            >
              <div className="mb-1 flex items-start justify-between">
                <h4 className="font-semibold text-white">{agent.name}</h4>
                {agent.rating && (
                  <span className="text-xs text-amber-400">
                    ⭐ {agent.rating.toFixed(1)}
                  </span>
                )}
              </div>

              <p className="mb-2 text-xs text-slate-300">{agent.description}</p>

              <div className="rounded bg-emerald-500/10 p-2 text-xs text-emerald-300">
                <span className="font-semibold">Why:</span> {agent.relevance}
              </div>

              {agent.address && (
                <button
                  onClick={() => handleBookmark(agent)}
                  disabled={isBookmarked}
                  className={`mt-2 w-full rounded px-3 py-1 text-xs font-medium text-white transition-colors ${
                    isBookmarked
                      ? "bg-slate-600 cursor-not-allowed"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  {isBookmarked ? "✓ Bookmarked" : "Bookmark agent"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Confidence indicator */}
      {displaySource === "current" && recommendation && (
        <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
          <span>Confidence</span>
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-700">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${recommendation.confidence * 100}%` }}
              />
            </div>
            <span>{Math.round(recommendation.confidence * 100)}%</span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Usage Example in your video call page:
 *
 * import { AgentRecommender } from './AgentRecommender';
 *
 * function VideoCallPage() {
 *   const [transcript, setTranscript] = useState('');
 *
 *   // Update transcript from your STT/captions
 *   useEffect(() => {
 *     // Your transcription logic here
 *     // setTranscript(newTranscript);
 *   }, []);
 *
 *   return (
 *     <div>
 *       <LiveKitRoom>
 *         // Your video tiles here
 *       </LiveKitRoom>
 *
 *       <AgentRecommender
 *         transcript={transcript}
 *         useWebSocket={true}
 *         apiUrl="http://localhost:8001"
 *       />
 *     </div>
 *   );
 * }
 */
