"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import {
  SignInButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  UserButton,
} from "@clerk/nextjs";
import { Button } from "~/components/ui/button";
import { useCameraHeader } from "~/components/camera-header-provider";
import {
  Users,
  Settings,
  Sparkles,
  Phone,
  PhoneOff,
  Copy,
  CheckSquare,
  Download,
  Mail,
  X,
} from "lucide-react";
import type { ActionItem, Decision } from "~/lib/action-item-extractor";

export function DynamicHeader() {
  const pathname = usePathname();
  const { data } = useCameraHeader();
  const isCameraPage = pathname === "/camera";
  const [showIntelligence, setShowIntelligence] = useState(false);
  const [showCallInput, setShowCallInput] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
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

  // Show compact camera interface in header when on camera page with data
  if (isCameraPage && data) {
    const totalItems =
      (data.header.actionItems?.length || 0) +
      (data.header.decisions?.length || 0);

    return (
      <div className="flex w-full items-center justify-between gap-3">
        {/* Left: Mesh logo */}
        <h1 className="text-2xl font-bold">Mesh</h1>

        {/* Center: Compact meeting controls */}
        <div className="flex flex-1 items-center justify-center gap-2">
          {/* Connection status indicator */}
          <div className="flex items-center gap-2 rounded-md bg-gray-100 px-3 py-1.5 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                data.connection.peerConnectionState === "connected"
                  ? "bg-green-500"
                  : data.connection.peerConnectionState === "connecting"
                    ? "animate-pulse bg-yellow-500"
                    : "bg-gray-400"
              }`}
            />
            <span className="font-medium text-gray-700">
              {data.connection.isInCall
                ? "In Call"
                : data.connection.peerConnectionState === "ready"
                  ? "Ready"
                  : "Connecting..."}
            </span>
          </div>

          {/* Call controls */}
          {!data.connection.isInCall ? (
            <>
              {/* Start call button with inline input */}
              {!showCallInput ? (
                <Button
                  size="sm"
                  onClick={() => setShowCallInput(true)}
                  disabled={!data.connection.isCameraActive}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Phone className="mr-1.5 h-3.5 w-3.5" />
                  Start Call
                </Button>
              ) : (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={data.connection.remotePeerId}
                    onChange={(e) =>
                      data.connection.onRemotePeerIdChange(e.target.value)
                    }
                    placeholder="Peer ID"
                    className="w-32 rounded border border-gray-300 px-2 py-1 text-xs focus:border-green-500 focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        data.connection.onCallPeer();
                        setShowCallInput(false);
                      }
                      if (e.key === "Escape") {
                        setShowCallInput(false);
                      }
                    }}
                    autoFocus
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      data.connection.onCallPeer();
                      setShowCallInput(false);
                    }}
                    disabled={!data.connection.remotePeerId}
                    className="h-7 bg-green-600 hover:bg-green-700"
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowCallInput(false)}
                    className="h-7"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}

              {/* Copy ID button */}
              <Button
                size="sm"
                variant="outline"
                onClick={data.connection.onCopyPeerId}
                className="h-7"
              >
                <Copy className="mr-1 h-3 w-3" />
                <span className="max-w-[80px] truncate text-xs">
                  {data.connection.myPeerId}
                </span>
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant="destructive"
              onClick={data.connection.onEndCall}
            >
              <PhoneOff className="mr-1.5 h-3.5 w-3.5" />
              End Call
            </Button>
          )}

          {/* Meeting Intelligence - Only show when in call */}
          {data.connection.isInCall && (
            <div className="relative" ref={dropdownRef}>
              <Button
                size="sm"
                variant={totalItems > 0 ? "default" : "outline"}
                onClick={() => setShowIntelligence(!showIntelligence)}
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                {totalItems > 0 && (
                  <span className="font-bold">{totalItems}</span>
                )}
              </Button>

              {/* Intelligence Dropdown */}
              {showIntelligence && (
                <div className="absolute top-full right-0 z-50 mt-2 w-[420px] rounded-lg border border-gray-200 bg-white shadow-2xl">
                  <div className="flex items-center justify-between border-b bg-gradient-to-r from-blue-50 to-purple-50 p-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-blue-600" />
                      <h3 className="text-sm font-semibold">
                        Meeting Intelligence
                      </h3>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowIntelligence(false)}
                      className="h-6 w-6 p-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="max-h-[400px] overflow-y-auto p-3">
                    {data.header.actionItems &&
                      data.header.actionItems.length > 0 && (
                        <div className="mb-3">
                          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-gray-700">
                            <CheckSquare className="h-3.5 w-3.5 text-green-600" />
                            Action Items ({data.header.actionItems.length})
                          </div>
                          <div className="space-y-2">
                            {data.header.actionItems.map((item: ActionItem) => (
                              <div
                                key={item.id}
                                className="rounded border bg-white p-2 text-xs"
                              >
                                <div className="font-medium">
                                  {item.description}
                                </div>
                                {item.assignee && (
                                  <div className="mt-1 text-[10px] text-gray-600">
                                    Assigned: {item.assignee}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    {data.header.decisions &&
                      data.header.decisions.length > 0 && (
                        <div className="mb-3">
                          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-gray-700">
                            <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                            Decisions ({data.header.decisions.length})
                          </div>
                          <div className="space-y-2">
                            {data.header.decisions.map((decision: Decision) => (
                              <div
                                key={decision.id}
                                className="rounded border border-purple-200 bg-purple-50 p-2 text-xs"
                              >
                                <div className="font-medium">
                                  {decision.description}
                                </div>
                                {decision.participants &&
                                  decision.participants.length > 0 && (
                                    <div className="mt-1 text-[10px] text-gray-600">
                                      By: {decision.participants.join(", ")}
                                    </div>
                                  )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    {totalItems === 0 && (
                      <div className="py-6 text-center text-xs text-gray-500">
                        <Sparkles className="mx-auto mb-2 h-6 w-6 text-gray-400" />
                        <p>No items detected yet</p>
                      </div>
                    )}
                  </div>

                  {totalItems > 0 && (
                    <div className="flex gap-1 border-t bg-gray-50 p-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          data.header.onCopySummary();
                          setShowIntelligence(false);
                        }}
                        className="flex-1 text-[10px]"
                      >
                        <Copy className="mr-1 h-3 w-3" />
                        Copy
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          data.header.onExportText();
                          setShowIntelligence(false);
                        }}
                        className="flex-1 text-[10px]"
                      >
                        <Download className="mr-1 h-3 w-3" />
                        Export
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          data.header.onEmailSummary();
                          setShowIntelligence(false);
                        }}
                        className="flex-1 text-[10px]"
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
        </div>

        {/* Right: Settings, Manage People, User */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={data.header.onSettingsClick}
          >
            <Settings className="mr-1.5 h-3.5 w-3.5" />
            Settings
          </Button>
          <Link href="/camera/manage">
            <Button size="sm" variant="outline">
              <Users className="mr-1.5 h-3.5 w-3.5" />
              People ({data.header.dbStats?.peopleCount ?? 0})
            </Button>
          </Link>
          <SignedIn>
            <UserButton />
          </SignedIn>
        </div>
      </div>
    );
  }

  // Show simplified header on camera page while loading
  if (isCameraPage) {
    return (
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Mesh</h1>
        <SignedIn>
          <UserButton />
        </SignedIn>
      </div>
    );
  }

  // Default header for other pages
  return (
    <div className="flex items-center justify-between">
      <Link href="/" className="text-xl font-bold">
        Mesh
      </Link>
      <div className="flex items-center gap-4">
        <SignedOut>
          <SignInButton mode="modal" />
          <SignUpButton mode="modal" />
        </SignedOut>
        <SignedIn>
          <UserButton />
        </SignedIn>
      </div>
    </div>
  );
}
