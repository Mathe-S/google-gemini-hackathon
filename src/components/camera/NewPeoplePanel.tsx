"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { PanelHeader } from "./PanelHeader";
import { Users, AlertCircle, Check, X } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { formatTime } from "~/lib/utils/formatting";

export interface DetectedPerson {
  id: string;
  timestamp: number;
  thumbnail?: string;
  confidence?: number;
  detectionCount?: number;
  isCapturing?: boolean;
  captureProgress?: { current: number; total: number };
}

interface NewPeoplePanelProps {
  isMinimized: boolean;
  onToggleMinimize: () => void;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  enabled?: boolean;
  detectedPeople?: DetectedPerson[]; // Pass in detected people from parent
  onNamePerson?: (personId: string, name: string) => void; // Callback to name a person
  onDismissPerson?: (personId: string) => void; // Callback to dismiss a person
  onDismissAll?: () => Promise<void>; // Callback to dismiss all people
  expectedParticipants?: string[]; // Expected participant names from pre-meeting brief
}

export function NewPeoplePanel({
  isMinimized,
  onToggleMinimize,
  videoRef,
  enabled = true,
  detectedPeople: externalDetectedPeople,
  onNamePerson,
  onDismissPerson,
  onDismissAll,
  expectedParticipants = [],
}: NewPeoplePanelProps) {
  const [internalDetectedPeople, setInternalDetectedPeople] = useState<DetectedPerson[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const seenFacesRef = useRef<Set<string>>(new Set());
  
  // Track which person is being named
  const [namingPersonId, setNamingPersonId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  
  // Use external detected people if provided, otherwise use internal state
  const detectedPeople = externalDetectedPeople ?? internalDetectedPeople;
  
  // Handle name submission
  const handleSubmitName = (personId: string) => {
    if (nameInput.trim() && onNamePerson) {
      onNamePerson(personId, nameInput.trim());
      setNamingPersonId(null);
      setNameInput("");
    }
  };
  
  // Handle cancel naming
  const handleCancelNaming = () => {
    setNamingPersonId(null);
    setNameInput("");
  };

  // Analyze video frame for new faces using Gemini Vision
  const analyzeFrame = useCallback(async () => {
    if (!videoRef?.current || !enabled) return;

    const video = videoRef.current;
    if (video.readyState < 2) return; // Wait for video to be ready

    setIsAnalyzing(true);
    setError(null);

    try {
      // Capture frame from video
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(video, 0, 0);
      const imageData = canvas.toDataURL("image/jpeg", 0.8);

      // TODO: Call Gemini Vision API to detect faces
      // For now, this is a placeholder
      // In production, you would:
      // 1. Send imageData to Gemini Vision API
      // 2. Get face detection results
      // 3. Compare with seenFacesRef to find new faces
      // 4. Add new faces to detectedPeople

      console.log("[NewPeople] Frame captured for analysis");

      // Placeholder: Simulate detection (remove in production)
      // Uncomment when Gemini Vision API is integrated
      /*
      const response = await fetch('/api/detect-faces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: imageData }),
      });
      
      const data = await response.json();
      
      if (data.faces && data.faces.length > 0) {
        data.faces.forEach((face: any) => {
          const faceId = face.id || `face_${Date.now()}`;
          if (!seenFacesRef.current.has(faceId)) {
            seenFacesRef.current.add(faceId);
            setDetectedPeople(prev => [...prev, {
              id: faceId,
              timestamp: Date.now(),
              thumbnail: face.thumbnail,
              confidence: face.confidence,
            }]);
          }
        });
      }
      */
    } catch (err) {
      console.error("[NewPeople] Error analyzing frame:", err);
      setError("Failed to analyze video frame");
    } finally {
      setIsAnalyzing(false);
    }
  }, [videoRef, enabled]);

  // Set up periodic analysis
  useEffect(() => {
    if (!enabled) {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
        detectionIntervalRef.current = null;
      }
      return;
    }

    // Analyze every 3 seconds
    detectionIntervalRef.current = setInterval(() => {
      void analyzeFrame();
    }, 3000);

    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
    };
  }, [enabled, analyzeFrame]);

  if (isMinimized) {
    return (
      <div className="bg-white">
        <PanelHeader
          title="New People"
          icon={<Users className="h-4 w-4 text-purple-600" />}
          isMinimized={isMinimized}
          onToggleMinimize={onToggleMinimize}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <PanelHeader
        title="New People Detected"
        icon={<Users className="h-4 w-4 text-purple-600" />}
        isMinimized={isMinimized}
        onToggleMinimize={onToggleMinimize}
      />
      <div className="flex-1 overflow-y-auto p-4">
        {/* Dismiss All Button */}
        {detectedPeople.length > 1 && onDismissAll && (
          <div className="mb-3">
            <Button
              size="sm"
              variant="destructive"
              onClick={() => void onDismissAll()}
              className="w-full"
            >
              Dismiss All ({detectedPeople.length})
            </Button>
          </div>
        )}
        {error && (
          <div className="mb-3 flex items-center gap-2 rounded bg-red-100 p-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}
        {isAnalyzing && detectedPeople.length === 0 && (
          <div className="flex items-center justify-center py-8 text-gray-500">
            <div className="text-center">
              <div className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-purple-500 border-t-transparent" />
              <p className="text-sm">Analyzing video...</p>
            </div>
          </div>
        )}
        {!isAnalyzing && detectedPeople.length === 0 && !error && (
          <div className="flex items-center justify-center py-8 text-gray-500">
            <p className="text-sm">No new people detected yet</p>
          </div>
        )}
        {detectedPeople.length > 0 && (
          <div className="space-y-3">
            {detectedPeople.map((person) => {
              const time = formatTime(person.timestamp);
              return (
                <div
                  key={person.id}
                  className="rounded-lg border border-purple-200 bg-purple-50 p-3"
                >
                  <div className="flex items-start gap-3">
                    {person.thumbnail ? (
                      <img
                        src={person.thumbnail}
                        alt="Detected person"
                        className="h-12 w-12 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-200">
                        <Users className="h-6 w-6 text-purple-600" />
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-gray-900">
                        Unknown Person
                      </p>
                      <p className="text-xs text-gray-600">First seen: {time}</p>
                      {person.detectionCount && !person.isCapturing && (
                        <p className="text-xs text-purple-600 font-medium">
                          Seen {person.detectionCount} times
                        </p>
                      )}
                      
                      {/* Capture progress */}
                      {person.isCapturing && person.captureProgress && (
                        <div className="mt-1">
                          <p className="text-xs text-blue-600 font-medium">
                            Capturing photos: {person.captureProgress.current}/{person.captureProgress.total}
                          </p>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                            <div
                              className="h-full bg-blue-600 transition-all duration-300"
                              style={{
                                width: `${(person.captureProgress.current / person.captureProgress.total) * 100}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                      
                      {/* Name input section */}
                      {!person.isCapturing && namingPersonId === person.id ? (
                        <div className="mt-2 flex items-center gap-1">
                          <Input
                            type="text"
                            placeholder="Enter name..."
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                handleSubmitName(person.id);
                              } else if (e.key === "Escape") {
                                handleCancelNaming();
                              }
                            }}
                            className="h-7 text-xs"
                            autoFocus
                          />
                          <Button
                            size="sm"
                            onClick={() => handleSubmitName(person.id)}
                            className="h-7 w-7 p-0 bg-green-600 hover:bg-green-700"
                          >
                            <Check className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleCancelNaming}
                            className="h-7 w-7 p-0"
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <div className="mt-2 space-y-1">
                          {/* Quick-select buttons for expected participants */}
                          {expectedParticipants.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {expectedParticipants.map((name) => (
                                <Button
                                  key={name}
                                  size="sm"
                                  onClick={() => {
                                    if (onNamePerson) {
                                      onNamePerson(person.id, name);
                                    }
                                  }}
                                  className="h-6 px-2 text-xs bg-green-600 hover:bg-green-700"
                                >
                                  {name}
                                </Button>
                              ))}
                            </div>
                          )}
                          
                          {/* Manual name entry and dismiss */}
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              onClick={() => {
                                setNamingPersonId(person.id);
                                setNameInput("");
                              }}
                              className="h-6 flex-1 text-xs bg-purple-600 hover:bg-purple-700"
                            >
                              {expectedParticipants.length > 0 ? "Other" : "Name this person"}
                            </Button>
                            {onDismissPerson && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => onDismissPerson(person.id)}
                                className="h-6 px-2 text-xs border-gray-300 text-gray-600 hover:bg-gray-100"
                              >
                                Dismiss
                              </Button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
