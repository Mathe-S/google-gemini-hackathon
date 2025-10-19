"use client";

import { Button } from "~/components/ui/button";
import { Minimize2, Maximize2, X } from "lucide-react";

interface PanelHeaderProps {
  title: string;
  icon?: React.ReactNode;
  isMinimized: boolean;
  onToggleMinimize: () => void;
  onClose?: () => void;
  showClose?: boolean;
}

export function PanelHeader({
  title,
  icon,
  isMinimized,
  onToggleMinimize,
  onClose,
  showClose = false,
}: PanelHeaderProps) {
  return (
    <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-4 py-2">
      <div className="flex items-center gap-2">
        {icon}
        <h3 className="font-semibold text-gray-900">{title}</h3>
      </div>
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          variant="ghost"
          onClick={onToggleMinimize}
          className="h-7 w-7 p-0 text-gray-600 hover:text-gray-900"
        >
          {isMinimized ? (
            <Maximize2 className="h-4 w-4" />
          ) : (
            <Minimize2 className="h-4 w-4" />
          )}
        </Button>
        {showClose && onClose && (
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            className="h-7 w-7 p-0 text-gray-600 hover:text-red-600"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
