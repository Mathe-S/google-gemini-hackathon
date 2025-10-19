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

interface CameraHeaderContextValue {
  data: CameraHeaderData | null;
  setData: (data: CameraHeaderData | null) => void;
}

const CameraHeaderContext = createContext<CameraHeaderContextValue | null>(
  null,
);

export function CameraHeaderProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<CameraHeaderData | null>(null);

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
