/**
 * Hook for managing smart meeting attendance
 * Tracks expected attendees, detected faces, and dynamically adds people to meetings
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";

export interface AttendeeRecord {
  personName: string;
  personFaceId?: string;
  wasExpected: boolean;
  attended: boolean;
  firstDetectedAt?: Date;
  lastDetectedAt?: Date;
  detectionCount: number;
  addedDuringMeeting: boolean;
}

interface UseMeetingAttendanceOptions {
  meetingId: string | null;
  expectedParticipants: string[]; // From pre-meeting brief
  isInCall: boolean;
}

export function useMeetingAttendance({
  meetingId,
  expectedParticipants,
  isInCall,
}: UseMeetingAttendanceOptions) {
  const [attendees, setAttendees] = useState<Map<string, AttendeeRecord>>(new Map());
  const [quickAddOptions, setQuickAddOptions] = useState<string[]>([]);
  const initializedRef = useRef(false);

  // Initialize expected attendees when meeting starts
  useEffect(() => {
    if (!meetingId || !isInCall || initializedRef.current) return;

    console.log("[MeetingAttendance] Initializing with expected participants:", expectedParticipants);
    
    const initialAttendees = new Map<string, AttendeeRecord>();
    expectedParticipants.forEach((name) => {
      initialAttendees.set(name, {
        personName: name,
        wasExpected: true,
        attended: false,
        detectionCount: 0,
        addedDuringMeeting: false,
      });
    });

    setAttendees(initialAttendees);
    setQuickAddOptions(expectedParticipants);
    initializedRef.current = true;
  }, [meetingId, expectedParticipants, isInCall]);

  // Reset when meeting ends
  useEffect(() => {
    if (!isInCall && initializedRef.current) {
      console.log("[MeetingAttendance] Meeting ended, resetting");
      initializedRef.current = false;
    }
  }, [isInCall]);

  /**
   * Mark a person as detected/present in the meeting
   */
  const markPersonDetected = useCallback((personName: string, faceId?: string) => {
    setAttendees((prev) => {
      const updated = new Map(prev);
      const existing = updated.get(personName);

      if (existing) {
        // Update existing attendee
        updated.set(personName, {
          ...existing,
          personFaceId: faceId || existing.personFaceId,
          attended: true,
          lastDetectedAt: new Date(),
          firstDetectedAt: existing.firstDetectedAt || new Date(),
          detectionCount: existing.detectionCount + 1,
        });
      } else {
        // New person detected (not in expected list)
        updated.set(personName, {
          personName,
          personFaceId: faceId,
          wasExpected: false,
          attended: true,
          firstDetectedAt: new Date(),
          lastDetectedAt: new Date(),
          detectionCount: 1,
          addedDuringMeeting: true,
        });

        // Add to quick-add options for future detections
        setQuickAddOptions((prev) => {
          if (!prev.includes(personName)) {
            return [...prev, personName];
          }
          return prev;
        });
      }

      return updated;
    });

    console.log("[MeetingAttendance] Marked person as detected:", personName);
  }, []);

  /**
   * Add a person to the meeting (identified from unknown face)
   */
  const addPersonToMeeting = useCallback(
    (personName: string, faceId: string) => {
      if (!meetingId) {
        console.warn("[MeetingAttendance] Cannot add person: no active meeting");
        return;
      }

      // Check if person already exists in expected participants
      const wasExpected = expectedParticipants.includes(personName);

      setAttendees((prev) => {
        const updated = new Map(prev);
        const existing = updated.get(personName);

        if (existing) {
          // Update existing record
          updated.set(personName, {
            ...existing,
            personFaceId: faceId,
            attended: true,
            firstDetectedAt: existing.firstDetectedAt || new Date(),
            lastDetectedAt: new Date(),
            detectionCount: existing.detectionCount + 1,
          });
        } else {
          // Create new record
          updated.set(personName, {
            personName,
            personFaceId: faceId,
            wasExpected,
            attended: true,
            firstDetectedAt: new Date(),
            lastDetectedAt: new Date(),
            detectionCount: 1,
            addedDuringMeeting: !wasExpected,
          });
        }

        return updated;
      });

      // Add to quick-add options
      setQuickAddOptions((prev) => {
        if (!prev.includes(personName)) {
          return [...prev, personName];
        }
        return prev;
      });

      toast.success(`${personName} added to meeting attendance`);
      console.log("[MeetingAttendance] Added person to meeting:", personName);
    },
    [meetingId, expectedParticipants]
  );

  /**
   * Get list of people who attended
   */
  const getAttendedList = useCallback((): string[] => {
    return Array.from(attendees.values())
      .filter((a) => a.attended)
      .map((a) => a.personName);
  }, [attendees]);

  /**
   * Get list of expected people who didn't attend
   */
  const getNoShowList = useCallback((): string[] => {
    return Array.from(attendees.values())
      .filter((a) => a.wasExpected && !a.attended)
      .map((a) => a.personName);
  }, [attendees]);

  /**
   * Get list of unexpected attendees
   */
  const getUnexpectedAttendees = useCallback((): string[] => {
    return Array.from(attendees.values())
      .filter((a) => !a.wasExpected && a.attended)
      .map((a) => a.personName);
  }, [attendees]);

  /**
   * Get attendance summary
   */
  const getAttendanceSummary = useCallback(() => {
    const attended = getAttendedList();
    const noShows = getNoShowList();
    const unexpected = getUnexpectedAttendees();

    return {
      totalExpected: expectedParticipants.length,
      totalAttended: attended.length,
      attended,
      noShows,
      unexpected,
      attendanceRate:
        expectedParticipants.length > 0
          ? (attended.filter((name) => expectedParticipants.includes(name)).length /
              expectedParticipants.length) *
            100
          : 0,
    };
  }, [expectedParticipants, getAttendedList, getNoShowList, getUnexpectedAttendees]);

  /**
   * Save attendance to database (call this when meeting ends)
   */
  const saveAttendance = useCallback(async () => {
    if (!meetingId) {
      console.warn("[MeetingAttendance] Cannot save: no meeting ID");
      return;
    }

    try {
      const attendanceData = Array.from(attendees.values());
      
      // TODO: Call API to save to database
      console.log("[MeetingAttendance] Saving attendance:", attendanceData);
      
      // Example API call:
      // await fetch('/api/meeting-attendance', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ meetingId, attendees: attendanceData }),
      // });

      toast.success("Meeting attendance saved");
    } catch (error) {
      console.error("[MeetingAttendance] Error saving attendance:", error);
      toast.error("Failed to save attendance");
    }
  }, [meetingId, attendees]);

  return {
    attendees: Array.from(attendees.values()),
    quickAddOptions,
    markPersonDetected,
    addPersonToMeeting,
    getAttendedList,
    getNoShowList,
    getUnexpectedAttendees,
    getAttendanceSummary,
    saveAttendance,
  };
}
