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
      {!isCameraActive ? (
        <Button
          onClick={onStartCamera}
          className="flex-1"
          disabled={!modelsLoaded}
        >
          Start Camera
        </Button>
      ) : (
        <>
          <Button
            onClick={onStopCamera}
            variant="destructive"
            className="flex-1"
          >
            Stop Camera
          </Button>
          <Button
            onClick={onToggleOverlay}
            variant="outline"
            className="flex-1"
          >
            {showOverlay ? "Hide Overlay" : "Show Overlay"}
          </Button>
        </>
      )}
    </div>
  );
}
