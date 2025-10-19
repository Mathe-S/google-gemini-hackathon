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

interface UseAgentRecommendationsOptions {
  transcript: string;
  apiUrl?: string;
  pollInterval?: number;
  minTranscriptLength?: number;
}

export function useAgentRecommendations({
  transcript,
  apiUrl = "http://localhost:8001",
  pollInterval = 10000,
  minTranscriptLength = 20,
}: UseAgentRecommendationsOptions) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serviceAvailable, setServiceAvailable] = useState(false);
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
        return;
      }

      // Check if transcript changed significantly
      const textDiff = text.length - lastTranscriptRef.current.length;
      if (!force && text === lastTranscriptRef.current) {
        return;
      }

      if (!force && textDiff < 10 && lastTranscriptRef.current.length > 0) {
        return;
      }

      // Throttle requests
      const now = Date.now();
      if (!force && now - lastAnalysisTimeRef.current < 3000) {
        return;
      }

      lastTranscriptRef.current = text;
      lastAnalysisTimeRef.current = now;

      setIsLoading(true);
      setError(null);

      try {
        console.log(
          `[AgentRecommendations] Analyzing transcript (${text.length} chars)`,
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
            `[AgentRecommendations] API error ${response.status}:`,
            errorText,
          );
          throw new Error(`HTTP ${response.status}: ${errorText.substring(0, 100)}`);
        }

        const data = (await response.json()) as AgentRecommendation;

        if (data.agents_needed && data.recommended_agents?.length > 0) {
          setAgents(data.recommended_agents);
        }
      } catch (err) {
        console.error("[AgentRecommendations] Error:", err);
        setError(err instanceof Error ? err.message : "Analysis failed");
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

    if (transcript === lastTranscriptRef.current) return;

    const timeoutId = setTimeout(() => {
      void analyzeTranscript(transcript);
    }, 3000);

    return () => clearTimeout(timeoutId);
  }, [transcript, serviceAvailable, analyzeTranscript]);

  return {
    agents,
    isLoading,
    error,
    serviceAvailable,
  };
}
