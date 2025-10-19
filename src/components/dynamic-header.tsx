"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SignInButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  UserButton,
} from "@clerk/nextjs";
import { CameraHeader } from "~/components/camera/CameraHeader";
import { useCameraHeader } from "~/components/camera-header-provider";

export function DynamicHeader() {
  const pathname = usePathname();
  const { data } = useCameraHeader();
  const isCameraPage = pathname === "/camera";

  // Show CameraHeader on camera page if data is provided
  if (isCameraPage && data) {
    return (
      <div className="flex w-full items-center justify-between">
        <CameraHeader {...data} />
        <div className="ml-4">
          <SignedIn>
            <UserButton />
          </SignedIn>
        </div>
      </div>
    );
  }

  // Show simplified header on camera page while loading
  if (isCameraPage) {
    return (
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-bold">Mesh</h1>
        <SignedIn>
          <UserButton />
        </SignedIn>
      </div>
    );
  }

  // Default header for other pages
  return (
    <div className="flex items-center justify-between">
      <Link href="/" className="text-xl font-bold">
        Mesh
      </Link>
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
  );
}
