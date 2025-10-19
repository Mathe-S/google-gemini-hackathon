import Link from "next/link";
import { SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "~/components/ui/card";

const routes = [
  {
    href: "/meet",
    title: "Meeting Assistant",
    description:
      "AI-powered meeting assistant with real-time transcription and insights",
    icon: "🎥",
  },
  {
    href: "/camera",
    title: "Camera",
    description: "Face recognition and camera management",
    icon: "📷",
  },
  {
    href: "/camera/manage",
    title: "Camera Management",
    description: "Manage and configure your camera settings",
    icon: "⚙️",
  },
  {
    href: "/todo",
    title: "Todo List",
    description: "Manage your tasks and stay organized",
    icon: "✅",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <SignedOut>
        <div className="flex min-h-screen items-center justify-center px-4">
          <div className="w-full max-w-md space-y-8 text-center">
            <div className="space-y-2">
              <h1 className="text-4xl font-bold tracking-tight">Welcome</h1>
              <p className="text-muted-foreground text-lg">
                Sign in to access your dashboard
              </p>
            </div>
            <div className="flex justify-center">
              <SignInButton mode="modal">
                <button className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center gap-2 rounded-lg px-8 py-3 text-base font-semibold shadow-lg transition-all hover:shadow-xl">
                  Sign In
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                    <polyline points="10 17 15 12 10 7" />
                    <line x1="15" x2="3" y1="12" y2="12" />
                  </svg>
                </button>
              </SignInButton>
            </div>
          </div>
        </div>
      </SignedOut>

      <SignedIn>
        <div className="container mx-auto px-4 py-12">
          <div className="mb-12 text-center">
            <h1 className="mb-4 text-5xl font-bold tracking-tight">
              Dashboard
            </h1>
            <p className="text-muted-foreground text-xl">
              Choose a feature to get started
            </p>
          </div>

          <div className="mx-auto grid max-w-5xl gap-6 sm:grid-cols-2 lg:grid-cols-2">
            {routes.map((route) => (
              <Link key={route.href} href={route.href}>
                <Card className="group h-full transition-all hover:scale-[1.02] hover:shadow-xl">
                  <CardHeader className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="bg-primary/10 flex h-12 w-12 items-center justify-center rounded-lg text-2xl">
                        {route.icon}
                      </div>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-muted-foreground transition-transform group-hover:translate-x-1"
                      >
                        <path d="m9 18 6-6-6-6" />
                      </svg>
                    </div>
                    <div className="space-y-2">
                      <CardTitle className="text-2xl">{route.title}</CardTitle>
                      <CardDescription className="text-base">
                        {route.description}
                      </CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </SignedIn>
    </main>
  );
}
