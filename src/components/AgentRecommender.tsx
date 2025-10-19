"use client";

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
  transcript: string;
  apiUrl?: string;
  pollInterval?: number;
  minTranscriptLength?: number;
}

export function AgentRecommender({
  transcript,
  apiUrl = "http://localhost:8001",
  pollInterval = 10000, // Analyze every 10 seconds (reduced from 5 to prevent spam)
  minTranscriptLength = 20, // Lower threshold
}: AgentRecommenderProps) {
  const [recommendation, setRecommendation] =
    useState<AgentRecommendation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serviceAvailable, setServiceAvailable] = useState(false);
  const [bookmarkedAgents, setBookmarkedAgents] = useState<Agent[]>([]);
  const [previousResults, setPreviousResults] = useState<Agent[]>([]);
  const lastTranscriptRef = useRef<string>("");
  const lastAnalysisTimeRef = useRef<number>(0);

  // Check if service is available
  useEffect(() => {
    const checkService = async () => {
      try {
        const response = await fetch(`${apiUrl}/`, { method: "GET" });
        setServiceAvailable(response.ok);
      } catch {
        setServiceAvailable(false);
      }
    };
    void checkService();
    const interval = setInterval(() => void checkService(), 30000);
    return () => clearInterval(interval);
  }, [apiUrl]);

  const analyzeTranscript = useCallback(
    async (text: string, force = false) => {
      // Check minimum length
      if (!text || text.length < minTranscriptLength) {
        console.log(
          `[AgentRecommender] Transcript too short (${text.length} chars, need ${minTranscriptLength})`,
        );
        return;
      }

      // Check if transcript changed significantly (at least 10 new characters)
      const textDiff = text.length - lastTranscriptRef.current.length;
      if (!force && text === lastTranscriptRef.current) {
        console.log("[AgentRecommender] Transcript unchanged, skipping");
        return;
      }

      if (!force && textDiff < 10 && lastTranscriptRef.current.length > 0) {
        console.log(`[AgentRecommender] Only ${textDiff} new chars, skipping`);
        return;
      }

      // Throttle requests (don't analyze more than once every 3 seconds)
      const now = Date.now();
      if (!force && now - lastAnalysisTimeRef.current < 3000) {
        console.log(
          "[AgentRecommender] Throttling, too soon since last analysis",
        );
        return;
      }

      lastTranscriptRef.current = text;
      lastAnalysisTimeRef.current = now;
      setIsLoading(true);
      setError(null);

      try {
        console.log(
          `[AgentRecommender] Analyzing transcript (${text.length} chars, ${textDiff} new)`,
        );
        const response = await fetch(`${apiUrl}/api/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: text,
            max_agents: 3,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(
            `[AgentRecommender] API error ${response.status}:`,
            errorText,
          );
          throw new Error(
            `API error: ${response.status} - ${errorText.substring(0, 100)}`,
          );
        }

        const data = (await response.json()) as AgentRecommendation;
        console.log("[AgentRecommender] Received recommendation:", data);
        setRecommendation(data);
        // Cache the new results as previous results
        if (data.recommended_agents && data.recommended_agents.length > 0) {
          setPreviousResults(data.recommended_agents);
        }
        setServiceAvailable(true);
      } catch (err) {
        const errorMsg =
          err instanceof Error ? err.message : "Failed to get recommendations";
        setError(errorMsg);
        setServiceAvailable(false);
        console.error("[AgentRecommender] Error:", err);
      } finally {
        setIsLoading(false);
      }
    },
    [apiUrl, minTranscriptLength],
  );

  // Analyze on interval
  useEffect(() => {
    if (!serviceAvailable) return;

    const interval = setInterval(() => {
      if (transcript) {
        void analyzeTranscript(transcript);
      }
    }, pollInterval);

    return () => clearInterval(interval);
  }, [transcript, pollInterval, analyzeTranscript, serviceAvailable]);

  // Also analyze when transcript changes significantly
  useEffect(() => {
    if (!serviceAvailable || !transcript) return;

    // Skip if transcript hasn't changed enough
    if (transcript === lastTranscriptRef.current) return;

    // Debounce: wait 3 seconds after transcript stops changing
    const timeoutId = setTimeout(() => {
      void analyzeTranscript(transcript);
    }, 3000);

    return () => clearTimeout(timeoutId);
  }, [transcript, serviceAvailable, analyzeTranscript]);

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

  // Show error if there's one
  if (error && !serviceAvailable) {
    return (
      <div className="fixed top-20 right-4 z-50 w-80 rounded-lg border border-red-500/30 bg-gradient-to-br from-red-900/90 to-slate-900/90 p-4 shadow-2xl backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-2xl">❌</span>
          <div>
            <h3 className="font-bold text-red-300">Agent Service Error</h3>
            <p className="mt-1 text-xs text-slate-300">{error}</p>
            <p className="mt-2 text-xs text-slate-400">
              Check Python service logs for details
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Service not available warning
  if (!serviceAvailable) {
    return (
      <div className="fixed top-20 right-4 z-50 w-80 rounded-lg border border-amber-500/30 bg-gradient-to-br from-amber-900/90 to-slate-900/90 p-4 shadow-2xl backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-2xl">⚠️</span>
          <div>
            <h3 className="font-bold text-amber-300">Agent Service Offline</h3>
            <p className="text-xs text-slate-300">
              Start Python service:{" "}
              <code className="text-amber-200">
                cd agent_recommender && python main.py
              </code>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Show loading indicator when analyzing
  if (isLoading && !recommendation) {
    return (
      <div className="fixed top-20 right-4 z-50 w-80 rounded-lg border border-blue-500/30 bg-gradient-to-br from-blue-900/90 to-slate-900/90 p-4 shadow-2xl backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
          <div>
            <h3 className="font-bold text-blue-300">
              Analyzing Conversation...
            </h3>
            <p className="text-xs text-slate-300">
              Looking for relevant agents
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Show if we have any agents to display (bookmarked, previous, or new)
  if (displayAgents.length === 0) {
    return null;
  }

  return (
    <div className="fixed top-20 right-4 z-50 w-80 rounded-lg border border-emerald-500/30 bg-gradient-to-br from-emerald-900/90 to-slate-900/90 p-4 shadow-2xl backdrop-blur-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-lg font-bold text-emerald-300">
          {displaySource === "bookmarked" ? "⭐ Bookmarked Agents" : "🤖 Recommended Agents"}
        </h3>
        {isLoading && (
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
        )}
      </div>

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

      {error && (
        <div className="mb-3 rounded bg-red-500/20 p-2 text-xs text-red-300">
          {error}
        </div>
      )}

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
