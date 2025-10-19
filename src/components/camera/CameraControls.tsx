import { Button } from "~/components/ui/button";

interface CameraControlsProps {
  isCameraActive: boolean;
  modelsLoaded: boolean;
  showOverlay: boolean;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onToggleOverlay: () => void;
}

export function CameraControls({
  isCameraActive,
  modelsLoaded,
  showOverlay,
  onStartCamera,
  onStopCamera,
  onToggleOverlay,
}: CameraControlsProps) {
  return (
    <div className="flex gap-4">
      <Button
        onClick={isCameraActive ? onStopCamera : onStartCamera}
        className="flex-1 bg-white text-black hover:bg-gray-100"
        disabled={!isCameraActive && !modelsLoaded}
      >
        {isCameraActive ? "Stop Camera" : "Start Camera"}
      </Button>
      {isCameraActive && (
        <Button
          onClick={onToggleOverlay}
          variant="outline"
          className="flex-1 border-white text-white hover:bg-white/10"
        >
          {showOverlay ? "Hide Overlay" : "Show Overlay"}
        </Button>
      )}
    </div>
  );
}
