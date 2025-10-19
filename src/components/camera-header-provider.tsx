"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { ActionItem, Decision } from "~/lib/action-item-extractor";

interface CameraHeaderData {
  dbStats: {
    peopleCount: number;
    pendingUnknownsCount: number;
  };
  onSettingsClick: () => void;
  isInCall: boolean;
  actionItems: ActionItem[];
  decisions: Decision[];
  isProcessing: boolean;
  onExportText: () => void;
  onEmailSummary: () => void;
  onCopySummary: () => void;
}

interface P2PConnectionData {
  myPeerId: string;
  peerConnectionState: string;
  isInCall: boolean;
  remotePeerId: string;
  onRemotePeerIdChange: (value: string) => void;
  onCopyPeerId: () => void;
  onShareLink: () => void;
  onCallPeer: () => void;
  onEndCall: () => void;
  isCameraActive: boolean;
  onSetBrief?: () => void;
  hasBrief?: boolean;
}

interface CameraPageData {
  header: CameraHeaderData;
  connection: P2PConnectionData;
}

interface CameraHeaderContextValue {
  data: CameraPageData | null;
  setData: (data: CameraPageData | null) => void;
}

const CameraHeaderContext = createContext<CameraHeaderContextValue | null>(
  null,
);

export function CameraHeaderProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<CameraPageData | null>(null);

  return (
    <CameraHeaderContext.Provider value={{ data, setData }}>
      {children}
    </CameraHeaderContext.Provider>
  );
}

export function useCameraHeader() {
  const context = useContext(CameraHeaderContext);
  if (!context) {
    throw new Error(
      "useCameraHeader must be used within a CameraHeaderProvider",
    );
  }
  return context;
}
