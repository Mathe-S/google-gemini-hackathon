"use client";

import { useEffect, useRef, useState } from "react";
import { PanelHeader } from "./PanelHeader";
import { MessageSquare, Languages, X } from "lucide-react";
import { formatTime } from "~/lib/utils/formatting";
import { useTranslation } from "~/hooks/useTranslation";
import { Button } from "~/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";

export interface TranscriptMessage {
  userId: string;
  text: string;
  timestamp: number;
  isLocal: boolean;
  isFinal?: boolean;
  translatedText?: string;
}

interface TranscriptPanelProps {
  messages: TranscriptMessage[];
  isMinimized: boolean;
  onToggleMinimize: () => void;
  localUserId?: string;
  remoteUserId?: string;
}

// Language options for translation
const LANGUAGES = [
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "ru", name: "Russian" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "zh", name: "Chinese" },
  { code: "ar", name: "Arabic" },
  { code: "hi", name: "Hindi" },
];

export function TranscriptPanel({
  messages,
  isMinimized,
  onToggleMinimize,
  localUserId = "You",
  remoteUserId = "Other",
}: TranscriptPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [targetLanguage, setTargetLanguage] = useState("es");
  const [translatedMessages, setTranslatedMessages] = useState<Map<number, string>>(new Map());
  const translatingRef = useRef<Set<number>>(new Set());
  
  const { translate, isTranslating, isAvailable, error: translationError } = useTranslation({
    sourceLanguage: "en",
    targetLanguage,
  });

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

  // Handle translation of all messages
  const handleTranslateAll = async () => {
    if (!showTranslation) {
      setShowTranslation(true);
      // Translate all messages
      const newTranslations = new Map<number, string>();
      
      for (let i = 0; i < groupedMessages.length; i++) {
        const msg = groupedMessages[i]!;
        if (!translatedMessages.has(i)) {
          try {
            const translated = await translate(msg.text);
            newTranslations.set(i, translated);
            // Update state incrementally so user sees progress
            setTranslatedMessages(prev => new Map([...prev, [i, translated]]));
          } catch (error) {
            console.error('[Translation] Failed to translate message:', error);
          }
        }
      }
    } else {
      setShowTranslation(false);
    }
  };

  // Auto-translate new messages when translation is enabled
  useEffect(() => {
    if (!showTranslation) return;

    const translateNewMessages = async () => {
      for (let i = 0; i < groupedMessages.length; i++) {
        // Skip if already translated or currently translating
        if (translatedMessages.has(i) || translatingRef.current.has(i)) {
          continue;
        }

        const msg = groupedMessages[i]!;
        
        // Mark as translating
        translatingRef.current.add(i);
        
        try {
          console.log(`[Translation] Translating message ${i}:`, msg.text.substring(0, 50));
          const translated = await translate(msg.text);
          console.log(`[Translation] Translated message ${i}:`, translated.substring(0, 50));
          setTranslatedMessages(prev => new Map([...prev, [i, translated]]));
        } catch (error) {
          console.error('[Translation] Failed to translate new message:', error);
        } finally {
          // Remove from translating set
          translatingRef.current.delete(i);
        }
      }
    };

    void translateNewMessages();
  }, [groupedMessages, showTranslation, translate]);

  // Clear translations when language changes
  useEffect(() => {
    setTranslatedMessages(new Map());
    translatingRef.current.clear();
  }, [targetLanguage]);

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
      
      {/* Translation Controls */}
      <div className="border-b border-gray-200 bg-gray-50 p-2">
        <div className="flex items-center gap-2">
          <Select value={targetLanguage} onValueChange={setTargetLanguage}>
            <SelectTrigger className="h-8 w-32 text-xs">
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((lang) => (
                <SelectItem key={lang.code} value={lang.code} className="text-xs">
                  {lang.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Button
            size="sm"
            variant={showTranslation ? "default" : "outline"}
            onClick={handleTranslateAll}
            disabled={!isAvailable || groupedMessages.length === 0}
            className="h-8 text-xs"
          >
            <Languages className="mr-1 h-3 w-3" />
            {showTranslation ? "Hide Translation" : "Translate"}
          </Button>
          
          {isTranslating && (
            <span className="text-xs text-gray-500">Translating...</span>
          )}
        </div>
        
        {translationError && (
          <div className="mt-1 text-xs text-red-600">
            {translationError}
          </div>
        )}
        
        {isAvailable && !translationError && (
          <div className="mt-1 text-xs text-green-600">
            ✓ Translation powered by Gemini AI
          </div>
        )}
      </div>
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
            const time = formatTime(msg.timestamp);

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
                {/* Show translated text if available, otherwise show original */}
                {showTranslation && translatedMessages.has(idx) ? (
                  <div>
                    <div className="flex items-center gap-1 mb-1">
                      <Languages className="h-3 w-3 text-purple-600" />
                      <span className="text-xs font-medium text-purple-600">
                        {LANGUAGES.find(l => l.code === targetLanguage)?.name}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-900">
                      {translatedMessages.get(idx)}
                    </p>
                  </div>
                ) : showTranslation && !translatedMessages.has(idx) ? (
                  <div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-500 italic">
                      Translating...
                    </p>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-900">
                    {msg.text}
                    {msg.liveText && (
                      <span className="text-gray-600 italic">
                        {" "}{msg.liveText}
                        <span className="animate-pulse">|</span>
                      </span>
                    )}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
