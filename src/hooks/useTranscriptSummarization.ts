import { useCallback, useRef } from "react";
import { GoogleGenAI, Type } from "@google/genai";
import { api } from "~/trpc/react";
import { toast } from "sonner";

interface SummarizationResult {
  summary: string;
  actionItems: string[];
  keyTopics: string[];
  importantPeople: Array<{
    name: string;
    context: string;
    mentions: number;
  }>;
}

export function useTranscriptSummarization() {
  const saveSummaryMutation = api.meeting.saveSummary.useMutation();
  const isProcessingRef = useRef(false);

  const summarizeTranscript = useCallback(
    async (
      transcript: string,
      meetingId: string,
      userId?: string,
      participants?: string[],
      duration?: number,
    ): Promise<SummarizationResult | null> => {
      if (isProcessingRef.current) {
        console.log("[Summarization] Already processing, skipping");
        return null;
      }

      if (!transcript || transcript.length < 50) {
        console.log("[Summarization] Transcript too short");
        return null;
      }

      isProcessingRef.current = true;

      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY!,
        });

        console.log("[Summarization] Generating summary...");

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: `Analyze the following meeting transcript and provide:
1. A concise summary of the main discussion points
2. A list of action items mentioned
3. Key topics discussed
4. Important people mentioned with their context

Transcript:
"${transcript}"

Provide your response in structured JSON format.`,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                actionItems: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                keyTopics: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                importantPeople: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      context: { type: Type.STRING },
                      mentions: { type: Type.NUMBER },
                    },
                  },
                },
              },
            },
          },
        });

        const result = JSON.parse(
          response.text ?? "{}",
        ) as SummarizationResult;

        console.log("[Summarization] Summary generated:", result);

        // Save to database
        await saveSummaryMutation.mutateAsync({
          meetingId,
          userId,
          summaryText: result.summary,
          actionItems: result.actionItems,
          keyTopics: result.keyTopics,
          importantPeopleInfo: result.importantPeople,
          participants,
          duration,
        });

        toast.success("Meeting summary saved!");

        return result;
      } catch (error) {
        console.error("[Summarization] Error:", error);
        toast.error("Failed to generate meeting summary");
        return null;
      } finally {
        isProcessingRef.current = false;
      }
    },
    [saveSummaryMutation],
  );

  return {
    summarizeTranscript,
    isSaving: saveSummaryMutation.isPending,
  };
}
