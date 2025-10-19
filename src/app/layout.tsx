import "~/styles/globals.css";

import { type Metadata } from "next";
import { Geist } from "next/font/google";
import {
  ClerkProvider,
  SignInButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  UserButton,
} from "@clerk/nextjs";

import { TRPCReactProvider } from "~/trpc/react";
import { Toaster } from "~/components/ui/sonner";
import { UserSyncProvider } from "~/components/user-sync-provider";
import Link from "next/link";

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
          <header className="border-b">
            <div className="container mx-auto flex items-center justify-between px-4 py-3">
              <Link href="/">Home</Link>
              <div className="flex items-center gap-4">
                <SignedOut>
                  <SignInButton mode="modal" />
                  <SignUpButton mode="modal" />
                </SignedOut>
                <SignedIn>
                  <UserButton />
                </SignedIn>
              </div>
            </div>
          </header>
          <TRPCReactProvider>
            <UserSyncProvider>{children}</UserSyncProvider>
          </TRPCReactProvider>
          <Toaster position="top-right" />
        </body>
      </html>
    </ClerkProvider>
  );
}
