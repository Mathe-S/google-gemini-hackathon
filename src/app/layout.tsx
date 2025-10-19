import "~/styles/globals.css";

import { type Metadata } from "next";
import { Geist } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";

import { TRPCReactProvider } from "~/trpc/react";
import { Toaster } from "~/components/ui/sonner";
import { UserSyncProvider } from "~/components/user-sync-provider";
import { CameraHeaderProvider } from "~/components/camera-header-provider";
import { DynamicHeader } from "~/components/dynamic-header";

export const metadata: Metadata = {
  title: "Team | Google Gemini Hackathon 2",
  description:
    "Building multimodal AI agents with Google Gemini - Team Artem, Oleg & Mathe",
  icons: [{ rel: "icon", url: "/favicon.ico" }],
};

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider>
      <html lang="en" className={`${geist.variable}`}>
        <body>
          <TRPCReactProvider>
            <UserSyncProvider>
              <CameraHeaderProvider>
                <header className="border-b border-gray-200 bg-white">
                  <div className="container mx-auto px-4 py-3">
                    <DynamicHeader />
                  </div>
                </header>
                {children}
              </CameraHeaderProvider>
            </UserSyncProvider>
          </TRPCReactProvider>
          <Toaster position="top-right" />
        </body>
      </html>
    </ClerkProvider>
  );
}
