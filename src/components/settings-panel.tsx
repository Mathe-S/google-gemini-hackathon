"use client";

import { Card } from "~/components/ui/card";
import { Label } from "~/components/ui/label";
import { Slider } from "~/components/ui/slider";
import { Switch } from "~/components/ui/switch";
import { Button } from "~/components/ui/button";
import { X, Settings as SettingsIcon, RotateCcw, Info } from "lucide-react";
import {
  type RecognitionSettings,
  formatThreshold,
  getSensitivityDescription,
} from "~/lib/settings";

interface SettingsPanelProps {
  settings: RecognitionSettings;
  onSettingsChange: (settings: RecognitionSettings) => void;
  onClose: () => void;
  onReset: () => void;
}

export function SettingsPanel({
  settings,
  onSettingsChange,
  onClose,
  onReset,
}: SettingsPanelProps) {
  const handleThresholdChange = (value: number[]) => {
    onSettingsChange({
      ...settings,
      matchThreshold: value[0]!,
    });
  };

  const handleIntervalChange = (interval: number) => {
    onSettingsChange({
      ...settings,
      detectionInterval: interval,
    });
  };

  const handleOverlayToggle = (checked: boolean) => {
    onSettingsChange({
      ...settings,
      showOverlay: checked,
    });
  };

  const handleDebugToggle = (checked: boolean) => {
    onSettingsChange({
      ...settings,
      debugMode: checked,
    });
  };

  return (
    <div className="bg-opacity-50 fixed inset-0 z-50 flex items-center justify-center bg-black">
      <Card className="w-full max-w-2xl overflow-hidden bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <SettingsIcon className="h-6 w-6 text-blue-600" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                Recognition Settings
              </h2>
              <p className="text-sm text-gray-600">
                Customize face detection and recognition behavior
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-gray-600 transition-colors hover:bg-white hover:text-gray-900"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="max-h-[70vh] overflow-y-auto bg-white p-6">
          <div className="space-y-8">
            {/* Recognition Sensitivity */}
            <div className="space-y-4">
              <div>
                <Label className="text-base font-semibold text-gray-900">
                  Recognition Sensitivity
                </Label>
                <p className="mt-1 text-sm text-gray-600">
                  Control how strict face matching is
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-900">
                    Threshold: {formatThreshold(settings.matchThreshold)}
                  </span>
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-700">
                    {getSensitivityDescription(settings.matchThreshold)}
                  </span>
                </div>

                <div className="px-2">
                  <Slider
                    value={[settings.matchThreshold]}
                    onValueChange={handleThresholdChange}
                    min={0.3}
                    max={0.8}
                    step={0.05}
                    className="w-full [&_[role=slider]]:h-5 [&_[role=slider]]:w-5 [&_[role=slider]]:border-2 [&_[role=slider]]:border-blue-600 [&_[role=slider]]:bg-white [&_[role=slider]]:shadow-md [&>span:first-child]:h-2 [&>span:first-child]:bg-gray-200 [&>span:first-child>span]:bg-blue-600"
                  />
                </div>

                <div className="flex justify-between text-xs text-gray-500">
                  <span>More Lenient</span>
                  <span>More Strict</span>
                </div>

                <div className="rounded-lg bg-blue-50 p-3">
                  <div className="flex gap-2">
                    <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-600" />
                    <p className="text-sm text-blue-900">
                      <strong>Lower values</strong> recognize more easily (may
                      have false positives). <strong>Higher values</strong>{" "}
                      require closer matches (may miss recognitions).
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Detection Interval */}
            <div className="space-y-4">
              <div>
                <Label className="text-base font-semibold text-gray-900">
                  Detection Interval
                </Label>
                <p className="mt-1 text-sm text-gray-600">
                  How often to analyze video frames
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 250, label: "250ms", desc: "Fastest" },
                  { value: 500, label: "500ms", desc: "Fast ⭐" },
                  { value: 1000, label: "1000ms", desc: "Normal" },
                  { value: 2000, label: "2000ms", desc: "Slow" },
                ].map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleIntervalChange(option.value)}
                    className={`rounded-lg border-2 p-3 text-left transition-all ${
                      settings.detectionInterval === option.value
                        ? "border-blue-600 bg-blue-50"
                        : "border-gray-200 bg-white hover:border-blue-300 hover:bg-gray-50"
                    }`}
                  >
                    <div className="font-medium text-gray-900">
                      {option.label}
                    </div>
                    <div className="text-sm text-gray-600">{option.desc}</div>
                  </button>
                ))}
              </div>

              <div className="rounded-lg bg-yellow-50 p-3">
                <div className="flex gap-2">
                  <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-yellow-600" />
                  <p className="text-sm text-yellow-900">
                    Faster intervals use more CPU. 500ms is recommended for most
                    systems.
                  </p>
                </div>
              </div>
            </div>

            {/* Display Options */}
            <div className="space-y-4">
              <div>
                <Label className="text-base font-semibold text-gray-900">
                  Display Options
                </Label>
                <p className="mt-1 text-sm text-gray-600">
                  Customize what&apos;s shown on the video feed
                </p>
              </div>

              <div className="space-y-4">
                {/* Show Overlay */}
                <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-4">
                  <div className="flex-1">
                    <Label
                      htmlFor="show-overlay"
                      className="font-medium text-gray-900"
                    >
                      Show Face Overlay
                    </Label>
                    <p className="mt-1 text-sm text-gray-600">
                      Display bounding boxes and name labels on detected faces
                    </p>
                  </div>
                  <Switch
                    id="show-overlay"
                    checked={settings.showOverlay}
                    onCheckedChange={handleOverlayToggle}
                    className="data-[state=checked]:bg-blue-600 data-[state=unchecked]:bg-gray-300"
                  />
                </div>

                {/* Debug Mode */}
                <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-4">
                  <div className="flex-1">
                    <Label
                      htmlFor="debug-mode"
                      className="font-medium text-gray-900"
                    >
                      Debug Mode
                    </Label>
                    <p className="mt-1 text-sm text-gray-600">
                      Show additional debug information and confidence scores
                    </p>
                  </div>
                  <Switch
                    id="debug-mode"
                    checked={settings.debugMode}
                    onCheckedChange={handleDebugToggle}
                    className="data-[state=checked]:bg-blue-600 data-[state=unchecked]:bg-gray-300"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-6 py-4">
          <Button variant="outline" onClick={onReset}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset to Defaults
          </Button>
          <Button onClick={onClose}>Done</Button>
        </div>
      </Card>
    </div>
  );
}
