"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Card } from "~/components/ui/card";
import { X, ChevronDown, ChevronUp } from "lucide-react";

interface UnknownPersonNotificationProps {
  unknownId: string;
  croppedImage: string;
  detectionCount: number;
  onSubmit: (name: string) => void;
  onDismiss: () => void;
  onDismissAll?: () => void;
  queueLength?: number;
  isCapturing?: boolean;
  captureProgress?: { current: number; total: number };
}

/**
 * Notification component for unknown person detection
 * Displays when an unknown face is detected multiple times
 * Allows user to label the person or dismiss
 */
export function UnknownPersonNotification({
  unknownId,
  croppedImage,
  detectionCount,
  onSubmit,
  onDismiss,
  onDismissAll,
  queueLength = 1,
  isCapturing = false,
  captureProgress,
}: UnknownPersonNotificationProps) {
  const [name, setName] = useState("");
  const [isCollapsed, setIsCollapsed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus input when component mounts
  useEffect(() => {
    if (!isCapturing && inputRef.current && !isCollapsed) {
      inputRef.current.focus();
    }
  }, [isCapturing, isCollapsed]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onSubmit(name.trim());
      setName("");
    }
  };

  return (
    <Card className="fixed right-6 bottom-6 z-50 w-96 overflow-hidden border-2 border-blue-500 bg-white shadow-2xl dark:bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b bg-blue-50 px-4 py-3 dark:bg-blue-950">
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="flex flex-1 items-center gap-2 text-left"
          disabled={isCapturing}
        >
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100">
              Unknown Person Detected
            </h3>
            <p className="text-sm text-blue-700 dark:text-blue-300">
              Detected {detectionCount}{" "}
              {detectionCount === 1 ? "time" : "times"}
              {queueLength > 1 && (
                <span className="ml-2 rounded-full bg-blue-200 px-2 py-0.5 text-xs font-semibold text-blue-900 dark:bg-blue-800 dark:text-blue-100">
                  {queueLength} in queue
                </span>
              )}
            </p>
          </div>
          {isCollapsed ? (
            <ChevronDown className="h-5 w-5 text-blue-900 dark:text-blue-100" />
          ) : (
            <ChevronUp className="h-5 w-5 text-blue-900 dark:text-blue-100" />
          )}
        </button>
        <button
          onClick={onDismiss}
          className="ml-2 rounded-full p-1 transition-colors hover:bg-blue-100 dark:hover:bg-blue-900"
          disabled={isCapturing}
          aria-label="Dismiss"
        >
          <X className="h-5 w-5 text-blue-900 dark:text-blue-100" />
        </button>
      </div>

      {/* Content */}
      {!isCollapsed && (
        <div className="p-4">
          {/* Face Image */}
          <div className="mb-4 flex justify-center">
            <div className="relative h-40 w-40 overflow-hidden rounded-lg">
              <Image
                src={croppedImage}
                alt="Unknown person"
                width={160}
                height={160}
                className="h-full w-full rounded-lg border-2 border-gray-300 object-cover dark:border-gray-600"
              />
              {isCapturing && (
                <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-black/70">
                  <div className="text-center">
                    <div className="mx-auto mb-2 h-8 w-8 animate-spin rounded-full border-4 border-white border-t-transparent"></div>
                    <p className="text-xs font-medium text-white">
                      Capturing...
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Capture Progress */}
          {isCapturing && captureProgress && (
            <div className="mb-4">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  Capturing profile images
                </span>
                <span className="text-gray-600 dark:text-gray-400">
                  {captureProgress.current}/{captureProgress.total}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{
                    width: `${(captureProgress.current / captureProgress.total) * 100}%`,
                  }}
                />
              </div>
              <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
                Please stay in frame and move slightly for better recognition
              </p>
            </div>
          )}

          {/* Name Input Form */}
          {!isCapturing && (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor={`name-input-${unknownId}`}
                  className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                  Who is this?
                </label>
                <Input
                  ref={inputRef}
                  id={`name-input-${unknownId}`}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter person's name"
                  className="w-full"
                  disabled={isCapturing}
                />
              </div>

              <div className="space-y-2">
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    className="flex-1"
                    disabled={!name.trim() || isCapturing}
                  >
                    Add Person
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onDismiss}
                    disabled={isCapturing}
                  >
                    Dismiss
                  </Button>
                </div>
                {queueLength > 1 && onDismissAll && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={onDismissAll}
                    disabled={isCapturing}
                    className="w-full"
                  >
                    Dismiss All ({queueLength})
                  </Button>
                )}
              </div>
            </form>
          )}

          {/* Info Text */}
          {!isCapturing && (
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              After entering a name, we&apos;ll capture a few images to improve
              recognition accuracy.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
