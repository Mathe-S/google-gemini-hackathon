"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { Button } from "~/components/ui/button";
import {
  Users,
  Settings,
  CheckSquare,
  Sparkles,
  Download,
  Mail,
  Copy,
  ChevronDown,
  X,
} from "lucide-react";
import type { ActionItem, Decision } from "~/lib/action-item-extractor";

interface CameraHeaderProps {
  dbStats: {
    peopleCount: number;
    pendingUnknownsCount: number;
  };
  onSettingsClick: () => void;
  // Meeting Intelligence props
  isInCall?: boolean;
  actionItems?: ActionItem[];
  decisions?: Decision[];
  isProcessing?: boolean;
  onExportText?: () => void;
  onEmailSummary?: () => void;
  onCopySummary?: () => void;
}

export function CameraHeader({
  dbStats,
  onSettingsClick,
  isInCall = false,
  actionItems = [],
  decisions = [],
  isProcessing = false,
  onExportText,
  onEmailSummary,
  onCopySummary,
}: CameraHeaderProps) {
  const [showIntelligence, setShowIntelligence] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setShowIntelligence(false);
      }
    };

    if (showIntelligence) {
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [showIntelligence]);

  const totalItems = actionItems.length + decisions.length;

  return (
    <div className="flex w-full items-center justify-between">
      <h1 className="text-4xl font-bold">Mesh</h1>

      <div className="flex items-center gap-2">
        {/* Meeting Intelligence - Only show when in call */}
        {isInCall && (
          <div className="relative" ref={dropdownRef}>
            <Button
              variant={totalItems > 0 ? "default" : "outline"}
              onClick={() => setShowIntelligence(!showIntelligence)}
              className="relative"
            >
              <Sparkles className="mr-2 h-4 w-4" />
              Meeting Intelligence
              {totalItems > 0 && (
                <span className="ml-2 rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold">
                  {totalItems}
                </span>
              )}
              <ChevronDown
                className={`ml-2 h-3 w-3 transition-transform ${showIntelligence ? "rotate-180" : ""}`}
              />
            </Button>

            {/* Dropdown Panel */}
            {showIntelligence && (
              <div className="absolute top-full right-0 z-50 mt-2 max-h-[600px] w-[480px] overflow-hidden rounded-lg border border-gray-200 bg-white shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50 p-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-blue-600" />
                    <h3 className="font-semibold text-gray-900">
                      Live Intelligence
                    </h3>
                    {isProcessing && (
                      <div className="flex items-center gap-1 text-xs text-blue-600">
                        <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-600" />
                        Processing...
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowIntelligence(false)}
                    className="h-6 w-6 p-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* Content */}
                <div className="max-h-[400px] overflow-y-auto p-4">
                  {/* Action Items */}
                  {actionItems.length > 0 && (
                    <div className="mb-4">
                      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
                        <CheckSquare className="h-4 w-4 text-green-600" />
                        Action Items ({actionItems.length})
                      </div>
                      <div className="space-y-2">
                        {actionItems.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-md border border-gray-200 bg-white p-3 text-sm"
                          >
                            <div className="font-medium text-gray-900">
                              {item.description}
                            </div>
                            {item.assignee && (
                              <div className="mt-1 text-xs text-gray-600">
                                Assigned to: {item.assignee}
                              </div>
                            )}
                            {item.priority && (
                              <div
                                className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-medium ${
                                  item.priority === "high"
                                    ? "bg-red-100 text-red-700"
                                    : item.priority === "medium"
                                      ? "bg-yellow-100 text-yellow-700"
                                      : "bg-gray-100 text-gray-700"
                                }`}
                              >
                                {item.priority} priority
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Decisions */}
                  {decisions.length > 0 && (
                    <div className="mb-4">
                      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
                        <Sparkles className="h-4 w-4 text-purple-600" />
                        Decisions ({decisions.length})
                      </div>
                      <div className="space-y-2">
                        {decisions.map((decision) => (
                          <div
                            key={decision.id}
                            className="rounded-md border border-purple-200 bg-purple-50 p-3 text-sm"
                          >
                            <div className="font-medium text-gray-900">
                              {decision.description}
                            </div>
                            {decision.participants &&
                              decision.participants.length > 0 && (
                                <div className="mt-1 text-xs text-gray-600">
                                  Made by: {decision.participants.join(", ")}
                                </div>
                              )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Empty State */}
                  {actionItems.length === 0 && decisions.length === 0 && (
                    <div className="py-8 text-center text-gray-500">
                      <Sparkles className="mx-auto mb-2 h-8 w-8 text-gray-400" />
                      <p className="text-sm">
                        No action items or decisions detected yet.
                      </p>
                      <p className="mt-1 text-xs">
                        They&apos;ll appear here as the meeting progresses.
                      </p>
                    </div>
                  )}
                </div>

                {/* Footer - Export Actions */}
                {totalItems > 0 && (
                  <div className="flex gap-2 border-t border-gray-200 bg-gray-50 p-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onCopySummary}
                      className="flex-1 text-xs"
                    >
                      <Copy className="mr-1 h-3 w-3" />
                      Copy
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onExportText}
                      className="flex-1 text-xs"
                    >
                      <Download className="mr-1 h-3 w-3" />
                      Download
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onEmailSummary}
                      className="flex-1 text-xs"
                    >
                      <Mail className="mr-1 h-3 w-3" />
                      Email
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <Button variant="outline" onClick={onSettingsClick}>
          <Settings className="mr-2 h-4 w-4" />
          Settings
        </Button>
        <Link href="/camera/manage">
          <Button variant="outline">
            <Users className="mr-2 h-4 w-4" />
            Manage People ({dbStats?.peopleCount ?? 0})
          </Button>
        </Link>
      </div>
    </div>
  );
}
