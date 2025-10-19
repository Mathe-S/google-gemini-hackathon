"use client";

import { useState, useEffect, useCallback } from "react";
import { PanelHeader } from "./PanelHeader";
import { Bot, Star } from "lucide-react";
import { Button } from "~/components/ui/button";

export interface Agent {
  name: string;
  description: string;
  address?: string;
  rating?: number;
  relevance?: string;
}

interface AgentRecommendationsPanelProps {
  isMinimized: boolean;
  onToggleMinimize: () => void;
  userId?: string;
  agents?: Agent[];
}

export function AgentRecommendationsPanel({
  isMinimized,
  onToggleMinimize,
  userId = "default",
  agents = [],
}: AgentRecommendationsPanelProps) {
  const [interestedAgents, setInterestedAgents] = useState<string[]>([]);
  const [displayAgents, setDisplayAgents] = useState<Agent[]>([]);

  // Load interested agents from localStorage
  useEffect(() => {
    const cacheKey = `agent_interests_${userId}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        const data = JSON.parse(cached) as { interestedAgents: string[] };
        setInterestedAgents(data.interestedAgents || []);
      } catch (e) {
        console.error("Failed to load agent interests:", e);
      }
    }
  }, [userId]);

  // Update display agents when props change
  useEffect(() => {
    setDisplayAgents(agents);
  }, [agents]);

  // Auto-minimize when panel becomes empty
  useEffect(() => {
    const isEmpty = displayAgents.length === 0;
    if (isEmpty && !isMinimized) {
      onToggleMinimize();
    }
  }, [displayAgents.length, isMinimized, onToggleMinimize]);

  // Save interested agents to localStorage
  const saveInterests = useCallback(
    (interests: string[]) => {
      const cacheKey = `agent_interests_${userId}`;
      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          interestedAgents: interests,
          lastUpdated: Date.now(),
        }),
      );
    },
    [userId],
  );

  const handleToggleInterest = useCallback(
    (agentName: string) => {
      setInterestedAgents((prev) => {
        const newInterests = prev.includes(agentName)
          ? prev.filter((name) => name !== agentName)
          : [...prev, agentName];
        saveInterests(newInterests);
        return newInterests;
      });
    },
    [saveInterests],
  );

  if (isMinimized) {
    return (
      <div className="bg-white">
        <PanelHeader
          title="Agents"
          icon={<Bot className="h-4 w-4 text-emerald-600" />}
          isMinimized={isMinimized}
          onToggleMinimize={onToggleMinimize}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <PanelHeader
        title="Agent Recommendations"
        icon={<Bot className="h-4 w-4 text-emerald-600" />}
        isMinimized={isMinimized}
        onToggleMinimize={onToggleMinimize}
      />
      <div className="flex-1 overflow-y-auto p-4">
        {displayAgents.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-gray-500">
            <p className="text-sm">No agent recommendations yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayAgents.map((agent, idx) => {
              const isInterested = interestedAgents.includes(agent.name);
              return (
                <div
                  key={idx}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 transition-all hover:border-emerald-300"
                >
                  <div className="mb-1 flex items-start justify-between">
                    <h4 className="font-semibold text-gray-900">{agent.name}</h4>
                    {agent.rating && (
                      <span className="flex items-center gap-1 text-xs text-amber-600">
                        <Star className="h-3 w-3 fill-amber-500" />
                        {agent.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <p className="mb-2 text-xs text-gray-700">
                    {agent.description}
                  </p>
                  {agent.relevance && (
                    <div className="mb-2 rounded bg-emerald-100 p-2 text-xs text-emerald-800">
                      <span className="font-semibold">Why:</span>{" "}
                      {agent.relevance}
                    </div>
                  )}
                  <Button
                    size="sm"
                    onClick={() => handleToggleInterest(agent.name)}
                    className={`w-full text-xs ${
                      isInterested
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-gray-600 hover:bg-gray-700"
                    }`}
                  >
                    {isInterested ? "✓ Interested" : "I'm Interested"}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
