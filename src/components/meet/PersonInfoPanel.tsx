"use client";

import { useState, useEffect } from "react";
import { api } from "~/trpc/react";
import { Card, CardHeader, CardTitle, CardContent } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { User, MessageSquare, Lightbulb, AlertCircle, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "~/components/ui/button";

interface PersonInfoPanelProps {
  personName: string;
  personFaceId: string;
  meetingContext?: string;
}

export function PersonInfoPanel({ personName, personFaceId, meetingContext }: PersonInfoPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [hasAutoSynced, setHasAutoSynced] = useState(false);

  // Sync face with person notes on first detection
  const syncMutation = api.person.syncFaceWithNote.useMutation();

  // Get conversation advice
  const { data: advice, isLoading: isLoadingAdvice } = api.person.getConversationAdvice.useQuery(
    {
      personName,
      meetingContext,
    },
    {
      enabled: !!personName,
    }
  );

  // Auto-sync when person is first detected
  useEffect(() => {
    if (personName && personFaceId && !hasAutoSynced) {
      syncMutation.mutate(
        { personName, faceId: personFaceId },
        {
          onSuccess: () => {
            console.log(`[PersonInfoPanel] Auto-synced ${personName} with face ID ${personFaceId}`);
            setHasAutoSynced(true);
          },
          onError: (error) => {
            console.error("[PersonInfoPanel] Failed to auto-sync:", error);
          },
        }
      );
    }
  }, [personName, personFaceId, hasAutoSynced]);

  if (isLoadingAdvice) {
    return (
      <Card className="w-full">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <User className="h-4 w-4 animate-pulse" />
            <span>Loading person info...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!advice) {
    return null;
  }

  return (
    <Card className="w-full border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">{personName}</CardTitle>
            {!advice.hasNotes && (
              <Badge variant="outline" className="text-xs">
                New
              </Badge>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="h-8 w-8 p-0"
          >
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground mt-1">{advice.summary}</p>
      </CardHeader>

      {isExpanded && (
        <CardContent className="space-y-4 pt-0">
          {/* Talking Points */}
          {advice.talkingPoints.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <MessageSquare className="h-4 w-4 text-blue-500" />
                <h4 className="text-sm font-semibold">Talking Points</h4>
              </div>
              <ul className="space-y-1.5 ml-6">
                {advice.talkingPoints.map((point, idx) => (
                  <li key={idx} className="text-sm text-muted-foreground list-disc">
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Topics */}
          {advice.topics.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Lightbulb className="h-4 w-4 text-yellow-500" />
                <h4 className="text-sm font-semibold">Topics</h4>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {advice.topics.map((topic, idx) => (
                  <Badge key={idx} variant="secondary" className="text-xs">
                    {topic}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Warnings / Important Info */}
          {advice.warnings.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-orange-500" />
                <h4 className="text-sm font-semibold">Remember</h4>
              </div>
              <ul className="space-y-1.5 ml-6">
                {advice.warnings.map((warning, idx) => (
                  <li key={idx} className="text-sm text-muted-foreground list-disc">
                    {warning}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!advice.hasNotes && (
            <div className="text-xs text-muted-foreground italic border-t pt-3">
              No existing notes. Notes from this meeting will be saved automatically.
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
