/**
 * Hook to manage Meeting Intelligence sidebar state and actions
 * Enhanced with comprehensive summary generation and multiple export options
 */

import { useState, useCallback } from "react";
import type { ActionItem, Decision } from "~/lib/action-item-extractor";
import { toast } from "sonner";
import {
  generateSummary,
  generateEmailSubject,
  generateEmailBody,
  generateJSONExport,
  generateFilename,
  downloadTextFile,
  downloadJSONFile,
  copyToClipboard,
  openEmailClient,
  type MeetingMetadata,
  type Participant as SummaryParticipant,
} from "~/lib/meeting-summary-generator";

interface Participant {
  id: string;
  name: string;
  email?: string;
  photoUrl?: string;
}

export function useMeetingIntelligence() {
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Toggle sidebar collapse (for mobile/tablet)
  const toggleCollapse = useCallback(() => {
    setIsCollapsed(prev => !prev);
  }, []);

  /**
   * Helper to create meeting metadata
   */
  const createMetadata = useCallback(
    (meetingId: string, startTime?: Date, endTime?: Date): MeetingMetadata => {
      const now = new Date();
      const duration = startTime && endTime
        ? Math.floor((endTime.getTime() - startTime.getTime()) / 1000 / 60)
        : undefined;

      return {
        meetingId,
        date: startTime || now,
        durationMinutes: duration,
        startTime,
        endTime,
      };
    },
    []
  );

  /**
   * Convert participants to summary format
   */
  const convertParticipants = useCallback(
    (participants: Participant[]): SummaryParticipant[] => {
      return participants.map((p) => ({
        id: p.id,
        name: p.name,
        email: p.email,
        photoUrl: p.photoUrl,
      }));
    },
    []
  );

  /**
   * Export meeting summary as JSON
   */
  const exportSummary = useCallback((
    actionItems: ActionItem[],
    decisions: Decision[],
    meetingId: string,
    participants: Participant[]
  ) => {
    try {
      const metadata = createMetadata(meetingId);
      const summaryParticipants = convertParticipants(participants);
      const jsonData = generateJSONExport(
        metadata,
        actionItems,
        decisions,
        summaryParticipants
      );
      const filename = generateFilename(metadata, "json");
      downloadJSONFile(jsonData, filename);
      toast.success("Meeting summary exported as JSON!");
    } catch (error) {
      console.error("Error exporting summary:", error);
      toast.error("Failed to export summary");
    }
  }, [createMetadata, convertParticipants]);

  /**
   * Export as formatted text file
   */
  const exportAsText = useCallback((
    actionItems: ActionItem[],
    decisions: Decision[],
    meetingId: string,
    participants: Participant[]
  ) => {
    try {
      const metadata = createMetadata(meetingId);
      const summaryParticipants = convertParticipants(participants);
      const text = generateSummary(
        metadata,
        actionItems,
        decisions,
        summaryParticipants,
        {
          groupByAssignee: true,
          includeEmojis: true,
          includeContext: true,
          includeSignature: true,
        }
      );
      const filename = generateFilename(metadata, "txt");
      downloadTextFile(text, filename);
      toast.success("Meeting summary downloaded!");
    } catch (error) {
      console.error("Error exporting as text:", error);
      toast.error("Failed to export summary");
    }
  }, [createMetadata, convertParticipants]);

  /**
   * Email summary (opens mailto with formatted content)
   */
  const emailSummary = useCallback((
    actionItems: ActionItem[],
    decisions: Decision[],
    meetingId: string,
    participants: Participant[]
  ) => {
    try {
      const metadata = createMetadata(meetingId);
      const summaryParticipants = convertParticipants(participants);
      
      const subject = generateEmailSubject(metadata);
      const body = generateEmailBody(
        metadata,
        actionItems,
        decisions,
        summaryParticipants
      );

      // Extract participant emails
      const recipientEmails = participants
        .map((p) => p.email || (p.id.includes("@") ? p.id : null))
        .filter((email): email is string => email !== null);

      openEmailClient(subject, body, recipientEmails);
      toast.success("Opening email client...");
    } catch (error) {
      console.error("Error creating email:", error);
      toast.error("Failed to create email");
    }
  }, [createMetadata, convertParticipants]);

  /**
   * Copy summary to clipboard
   */
  const copySummaryToClipboard = useCallback(
    async (
      actionItems: ActionItem[],
      decisions: Decision[],
      meetingId: string,
      participants: Participant[]
    ) => {
      try {
        const metadata = createMetadata(meetingId);
        const summaryParticipants = convertParticipants(participants);
        
        const text = generateSummary(
          metadata,
          actionItems,
          decisions,
          summaryParticipants,
          {
            groupByAssignee: true,
            includeEmojis: true,
            includeContext: false, // Keep it concise for clipboard
            includeSignature: false,
          }
        );

        await copyToClipboard(text);
        toast.success("Summary copied to clipboard!");
      } catch (error) {
        console.error("Error copying to clipboard:", error);
        toast.error("Failed to copy summary. Please try again.");
      }
    },
    [createMetadata, convertParticipants]
  );

  return {
    isCollapsed,
    toggleCollapse,
    exportSummary,
    exportAsText,
    emailSummary,
    copySummaryToClipboard,
  };
}
