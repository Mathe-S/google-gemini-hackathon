"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";

export default function TestTranslationPage() {
  const [apiStatus, setApiStatus] = useState<string>("Checking...");
  const [testResult, setTestResult] = useState<string>("");
  const [isTranslating, setIsTranslating] = useState(false);

  const checkAPI = async () => {
    console.log("Checking Translation API...");
    
    // Check if Translator exists
    if (typeof Translator === 'undefined') {
      setApiStatus("❌ Translator API not found");
      console.log("Translator:", typeof Translator);
      return;
    }

    console.log("✅ Translator found:", Translator);

    try {
      // Check if translation is available
      const availability = await Translator.availability({
        sourceLanguage: "en",
        targetLanguage: "es",
      });

      console.log("availability result:", availability);
      setApiStatus(`✅ Translation API available: ${availability}`);
    } catch (error) {
      console.error("Error checking translation:", error);
      setApiStatus(`❌ Error: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const testTranslation = async () => {
    if (typeof Translator === 'undefined') {
      setTestResult("Translation API not available");
      return;
    }

    setIsTranslating(true);
    setTestResult("Translating...");

    try {
      const translator = await Translator.create({
        sourceLanguage: "en",
        targetLanguage: "es",
      });

      const result = await translator.translate("Hello, how are you today?");
      setTestResult(`Translation: ${result}`);
    } catch (error) {
      console.error("Translation error:", error);
      setTestResult(`Error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsTranslating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-8 text-3xl font-bold">Translation API Test</h1>

        <div className="space-y-4 rounded-lg bg-white p-6 shadow">
          <div>
            <h2 className="mb-2 text-lg font-semibold">API Status</h2>
            <p className="font-mono text-sm">{apiStatus}</p>
            <Button onClick={checkAPI} className="mt-2">
              Check API
            </Button>
          </div>

          <div className="border-t pt-4">
            <h2 className="mb-2 text-lg font-semibold">Test Translation</h2>
            <p className="mb-2 text-sm text-gray-600">
              Test text: "Hello, how are you today?"
            </p>
            <p className="mb-2 font-mono text-sm">{testResult}</p>
            <Button
              onClick={testTranslation}
              disabled={isTranslating}
              className="mt-2"
            >
              {isTranslating ? "Translating..." : "Test Translation"}
            </Button>
          </div>

          <div className="border-t pt-4">
            <h2 className="mb-2 text-lg font-semibold">Browser Info</h2>
            <p className="text-sm">
              User Agent: <span className="font-mono text-xs">{navigator.userAgent}</span>
            </p>
          </div>

          <div className="border-t pt-4">
            <h2 className="mb-2 text-lg font-semibold">Instructions</h2>
            <ol className="list-inside list-decimal space-y-1 text-sm text-gray-600">
              <li>Make sure you're using Chrome or Arc browser</li>
              <li>Enable the Translation API in chrome://flags</li>
              <li>Search for "translation" and enable relevant flags</li>
              <li>Restart your browser</li>
              <li>Click "Check API" to verify</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
