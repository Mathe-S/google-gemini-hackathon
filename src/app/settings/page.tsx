"use client";

import { useState, useEffect } from "react";
import { api } from "~/trpc/react";

export default function SettingsPage() {
  const [connectionCode, setConnectionCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<string>("");

  const { data: connectionStatus, refetch: refetchStatus } =
    api.user.getTelegramConnectionStatus.useQuery();

  const generateCode = api.user.generateTelegramConnectionCode.useMutation({
    onSuccess: (data) => {
      setConnectionCode(data.code);
      setExpiresAt(data.expiresAt);
    },
  });

  const disconnectTelegram = api.user.disconnectTelegram.useMutation({
    onSuccess: () => {
      setConnectionCode(null);
      setExpiresAt(null);
      void refetchStatus();
    },
  });

  // Update countdown timer
  useEffect(() => {
    if (!expiresAt) return;

    const interval = setInterval(() => {
      const now = new Date().getTime();
      const expiry = new Date(expiresAt).getTime();
      const diff = expiry - now;

      if (diff <= 0) {
        setTimeRemaining("Expired");
        setConnectionCode(null);
        setExpiresAt(null);
        clearInterval(interval);
      } else {
        const minutes = Math.floor(diff / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        setTimeRemaining(`${minutes}:${seconds.toString().padStart(2, "0")}`);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  return (
    <div className="container mx-auto max-w-2xl p-8">
      <h1 className="mb-8 text-3xl font-bold">Settings</h1>

      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-xl font-semibold">Telegram Connection</h2>

        {connectionStatus?.isConnected ? (
          <div>
            <div className="mb-4 flex items-center gap-2 text-green-600">
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
              <span className="font-medium">Connected to Telegram</span>
            </div>
            {connectionStatus.telegramId && (
              <p className="mb-4 text-sm text-gray-600">
                Telegram ID: {connectionStatus.telegramId}
              </p>
            )}
            <button
              onClick={() => disconnectTelegram.mutate()}
              disabled={disconnectTelegram.isPending}
              className="rounded bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50"
            >
              {disconnectTelegram.isPending ? "Disconnecting..." : "Disconnect"}
            </button>
          </div>
        ) : (
          <div>
            <p className="mb-4 text-gray-700">
              Connect your Telegram account to use the bot with your
              authenticated profile.
            </p>

            {!connectionCode ? (
              <button
                onClick={() => generateCode.mutate()}
                disabled={generateCode.isPending}
                className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {generateCode.isPending
                  ? "Generating..."
                  : "Generate Connection Code"}
              </button>
            ) : (
              <div className="mt-4 rounded-lg bg-gray-50 p-4">
                <div className="mb-4">
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Your Connection Code
                  </label>
                  <div className="rounded bg-white p-4 text-center">
                    <code className="text-3xl font-bold tracking-wider text-blue-600">
                      {connectionCode}
                    </code>
                  </div>
                  <p className="mt-2 text-sm text-gray-600">
                    Expires in: <span className="font-medium">{timeRemaining}</span>
                  </p>
                </div>

                <div className="space-y-2 text-sm text-gray-700">
                  <p className="font-medium">Instructions:</p>
                  <ol className="ml-4 list-decimal space-y-1">
                    <li>
                      Open Telegram and find{" "}
                      <a
                        href="https://t.me/hackathon_gemini_bot"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        @hackathon_gemini_bot
                      </a>
                    </li>
                    <li>
                      Send this message:{" "}
                      <code className="rounded bg-gray-200 px-1 py-0.5">
                        connect:{connectionCode}
                      </code>
                    </li>
                    <li>Wait for confirmation from the bot</li>
                    <li>Refresh this page to see your connected status</li>
                  </ol>
                </div>

                <button
                  onClick={() => void refetchStatus()}
                  className="mt-4 rounded border border-gray-300 bg-white px-4 py-2 text-gray-700 hover:bg-gray-50"
                >
                  Check Connection Status
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
