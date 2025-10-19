interface StatsDisplayProps {
  isCameraActive: boolean;
  modelsLoaded: boolean;
  isDetecting: boolean;
  isRemoteDetecting: boolean;
  isInCall: boolean;
  hasRemoteStream: boolean;
  localStats?: {
    totalFaces: number;
    knownFaces: number;
    unknownFaces: number;
  };
  remoteStats?: {
    totalFaces: number;
    knownFaces: number;
    unknownFaces: number;
  };
  dbStats?: {
    peopleCount: number;
    pendingUnknownsCount: number;
  };
}

export function StatsDisplay({
  isCameraActive,
  modelsLoaded,
  isDetecting,
  isRemoteDetecting,
  isInCall,
  hasRemoteStream,
  localStats,
  remoteStats,
  dbStats,
}: StatsDisplayProps) {
  if (!isCameraActive || !modelsLoaded) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Local Camera Stats */}
      <div className="space-y-2 rounded-lg bg-gray-100 p-4 text-sm">
        <h4 className="mb-2 font-semibold text-blue-600">
          Local Camera
        </h4>
        <div className="flex items-center justify-between">
          <span className="font-medium">Detection Status:</span>
          <span className={isDetecting ? "text-green-600" : "text-gray-600"}>
            {isDetecting ? "● Active" : "○ Inactive"}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-medium">Faces Detected:</span>
          <span>{localStats?.totalFaces ?? 0}</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-medium">Known Faces:</span>
          <span className="text-green-600">{localStats?.knownFaces ?? 0}</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-medium">Unknown Faces:</span>
          <span className="text-red-600">{localStats?.unknownFaces ?? 0}</span>
        </div>
      </div>

      {/* Remote Camera Stats */}
      {isInCall && hasRemoteStream && (
        <div className="space-y-2 rounded-lg bg-gray-100 p-4 text-sm">
          <h4 className="mb-2 font-semibold text-purple-600">
            Remote Camera
          </h4>
          <div className="flex items-center justify-between">
            <span className="font-medium">Detection Status:</span>
            <span
              className={isRemoteDetecting ? "text-green-600" : "text-gray-600"}
            >
              {isRemoteDetecting ? "● Active" : "○ Inactive"}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-medium">Faces Detected:</span>
            <span>{remoteStats?.totalFaces ?? 0}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-medium">Known Faces:</span>
            <span className="text-green-600">{remoteStats?.knownFaces ?? 0}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-medium">Unknown Faces:</span>
            <span className="text-red-600">{remoteStats?.unknownFaces ?? 0}</span>
          </div>
        </div>
      )}

      {/* Database Stats - Full Width */}
      <div
        className={`space-y-2 rounded-lg bg-blue-50 p-4 text-sm ${isInCall && hasRemoteStream ? "md:col-span-2" : ""}`}
      >
        <h4 className="mb-2 font-semibold text-blue-700">
          Database
        </h4>
        <div className="flex items-center justify-between">
          <span className="font-medium">People in Database:</span>
          <span>{dbStats?.peopleCount ?? 0}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-medium">Pending Unknowns:</span>
          <span>{dbStats?.pendingUnknownsCount ?? 0}</span>
        </div>
      </div>
    </div>
  );
}