"use client";

import { useEffect, useRef } from "react";
import { PanelHeader } from "./PanelHeader";
import { MessageSquare } from "lucide-react";

export interface TranscriptMessage {
  userId: string;
  text: string;
  timestamp: number;
  isLocal: boolean;
  isFinal?: boolean;
}

interface TranscriptPanelProps {
  messages: TranscriptMessage[];
  isMinimized: boolean;
  onToggleMinimize: () => void;
  localUserId?: string;
  remoteUserId?: string;
}

export function TranscriptPanel({
  messages,
  isMinimized,
  onToggleMinimize,
  localUserId = "You",
  remoteUserId = "Other",
}: TranscriptPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Group consecutive messages from same speaker into paragraphs
  // Include both final and non-final (live) messages in the same bubble
  const groupedMessages = messages.reduce((acc, msg) => {
    const lastGroup = acc[acc.length - 1];
    if (lastGroup && lastGroup.userId === msg.userId && lastGroup.isLocal === msg.isLocal) {
      // Same speaker - update or append
      if (!msg.isFinal && lastGroup.isFinal) {
        // Append live text to final text
        lastGroup.liveText = msg.text;
      } else if (!msg.isFinal && !lastGroup.isFinal) {
        // Update live text
        lastGroup.text = msg.text;
        lastGroup.liveText = undefined;
      } else if (msg.isFinal) {
        // Append final text
        lastGroup.text += " " + msg.text;
        lastGroup.liveText = undefined;
      }
      lastGroup.timestamp = msg.timestamp; // Use latest timestamp
      lastGroup.isFinal = msg.isFinal;
    } else {
      // New speaker, start new paragraph
      acc.push({ ...msg, liveText: undefined });
    }
    return acc;
  }, [] as (TranscriptMessage & { liveText?: string })[]);

  // Debug logging
  useEffect(() => {
    console.log('[TranscriptPanel] Messages:', messages.length, messages);
    console.log('[TranscriptPanel] Grouped:', groupedMessages.length, groupedMessages);
  }, [messages, groupedMessages]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current && !isMinimized) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isMinimized]);

  if (isMinimized) {
    return (
      <div className="border-b border-gray-200 bg-white">
        <PanelHeader
          title="Transcript"
          icon={<MessageSquare className="h-4 w-4 text-blue-600" />}
          isMinimized={isMinimized}
          onToggleMinimize={onToggleMinimize}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <PanelHeader
        title="Transcript"
        icon={<MessageSquare className="h-4 w-4 text-blue-600" />}
        isMinimized={isMinimized}
        onToggleMinimize={onToggleMinimize}
      />
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-3"
      >
        {groupedMessages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-gray-500">
            <p className="text-sm">Transcript will appear here...</p>
          </div>
        ) : (
          groupedMessages.map((msg, idx) => {
            const displayName = msg.isLocal ? localUserId : remoteUserId;
            const time = new Date(msg.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div
                key={idx}
                className={`rounded-lg p-3 ${
                  msg.isLocal
                    ? "bg-blue-50 border-l-4 border-blue-500"
                    : "bg-emerald-50 border-l-4 border-emerald-500"
                }`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span
                    className={`text-xs font-semibold ${
                      msg.isLocal ? "text-blue-700" : "text-emerald-700"
                    }`}
                  >
                    {displayName}
                  </span>
                  <span className="text-xs text-gray-500">{time}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-900">
                  {msg.text}
                  {msg.liveText && (
                    <span className="text-gray-600 italic">
                      {" "}{msg.liveText}
                      <span className="animate-pulse">|</span>
                    </span>
                  )}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
