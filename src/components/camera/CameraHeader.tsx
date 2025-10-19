import Link from "next/link";
import { Button } from "~/components/ui/button";
import { Users, Settings } from "lucide-react";

interface CameraHeaderProps {
  dbStats: {
    peopleCount: number;
    pendingUnknownsCount: number;
  };
  onSettingsClick: () => void;
}

export function CameraHeader({ dbStats, onSettingsClick }: CameraHeaderProps) {
  return (
    <div className="flex w-full max-w-4xl items-center justify-between">
      <h1 className="text-4xl font-bold">Face Recognition Camera</h1>
      <div className="flex gap-2">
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
