import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-black">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-black">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,113,227,0.15),transparent_50%)]" />

        <div className="relative container mx-auto px-6 py-24 sm:py-40 lg:px-8">
          <div className="text-center">
            <div className="mb-8 inline-block rounded-full bg-white/5 px-6 py-2.5 text-sm font-medium text-white/60 ring-1 ring-white/10 backdrop-blur-xl">
              Google Gemini Hackathon 2025
            </div>

            <h1 className="mb-6 text-6xl leading-none font-semibold tracking-tight text-white sm:text-8xl lg:text-9xl">
              Building the Future
              <br />
              <span className="bg-gradient-to-r from-blue-400 via-blue-500 to-blue-600 bg-clip-text text-transparent">
                with Multimodal AI
              </span>
            </h1>

            <p className="mx-auto mb-16 max-w-3xl text-xl leading-relaxed text-white/70 sm:text-2xl lg:text-3xl">
              Team of three passionate developers creating innovative multimodal
              agents powered by Google Gemini
            </p>

            <div className="flex flex-wrap items-center justify-center gap-6">
              <div className="rounded-2xl bg-white/5 px-8 py-5 ring-1 ring-white/10 backdrop-blur-xl">
                <div className="text-sm font-medium text-white/60">
                  Event Date
                </div>
                <div className="text-2xl font-semibold text-white">
                  Oct 18-19, 2025
                </div>
              </div>
              <div className="rounded-2xl bg-blue-600/10 px-8 py-5 ring-1 ring-blue-500/20 backdrop-blur-xl">
                <div className="text-sm font-medium text-blue-400/80">
                  Submission Due
                </div>
                <div className="text-2xl font-semibold text-blue-400">
                  Oct 19, 12:00 PM
                </div>
              </div>
            </div>

            <div className="mt-16">
              <Link
                href="/meet"
                className="inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-500 px-10 py-5 text-xl font-semibold text-white shadow-2xl shadow-cyan-500/50 ring-1 ring-white/20 backdrop-blur-xl transition-all duration-300 hover:scale-105 hover:shadow-cyan-500/70"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
                Try Meeting Assistant
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="relative bg-zinc-950 py-28">
        <div className="container mx-auto px-6 lg:px-8">
          <h2 className="mb-20 text-center text-5xl font-semibold tracking-tight text-white sm:text-6xl">
            Meet the Team
          </h2>

          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 sm:grid-cols-3">
            {[
              { name: "Artem", role: "Developer" },
              { name: "Oleg", role: "Developer" },
              { name: "Mathe", role: "Developer" },
            ].map((member) => (
              <div
                key={member.name}
                className="group relative overflow-hidden rounded-3xl bg-white/5 p-10 ring-1 ring-white/10 backdrop-blur-xl transition-all duration-500 hover:bg-white/10 hover:ring-white/20"
              >
                <div className="relative">
                  <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-4xl font-semibold text-white shadow-2xl shadow-blue-500/50">
                    {member.name[0]}
                  </div>
                  <h3 className="mb-2 text-3xl font-semibold text-white">
                    {member.name}
                  </h3>
                  <p className="text-lg text-white/60">{member.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Challenge Section */}
      <section className="relative bg-black py-28">
        <div className="container mx-auto px-6 lg:px-8">
          <div className="mx-auto max-w-5xl">
            <h2 className="mb-20 text-center text-5xl font-semibold tracking-tight text-white sm:text-6xl">
              The Challenge
            </h2>

            <div className="space-y-8">
              <div className="rounded-3xl bg-white/5 p-12 ring-1 ring-white/10 backdrop-blur-xl">
                <h3 className="mb-6 flex items-center gap-4 text-3xl font-semibold text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600/20 text-xl">
                    🎯
                  </span>
                  Multimodal Agents
                </h3>
                <p className="text-xl leading-relaxed text-white/70">
                  Develop innovative solutions using{" "}
                  <strong className="font-semibold text-blue-400">
                    Google Gemini
                  </strong>{" "}
                  as the foundation. Create new tools, apps, or services that
                  layer additional functionality, integrations, or experiences
                  on top of one of the most advanced multimodal AI systems
                  available.
                </p>
              </div>

              <div className="grid gap-8 sm:grid-cols-2">
                <div className="rounded-3xl bg-white/5 p-8 ring-1 ring-white/10 backdrop-blur-xl">
                  <h4 className="mb-4 text-2xl font-semibold text-white">
                    Open Source
                  </h4>
                  <p className="text-lg leading-relaxed text-white/60">
                    Everything must be fully open source under an approved
                    license
                  </p>
                </div>

                <div className="rounded-3xl bg-white/5 p-8 ring-1 ring-white/10 backdrop-blur-xl">
                  <h4 className="mb-4 text-2xl font-semibold text-white">
                    New Work Only
                  </h4>
                  <p className="text-lg leading-relaxed text-white/60">
                    All projects must be started from scratch during the
                    hackathon
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Schedule Section */}
      <section className="relative bg-zinc-950 py-28">
        <div className="container mx-auto px-6 lg:px-8">
          <h2 className="mb-20 text-center text-5xl font-semibold tracking-tight text-white sm:text-6xl">
            Event Schedule
          </h2>

          <div className="mx-auto max-w-5xl space-y-8">
            {/* Saturday */}
            <div className="rounded-3xl bg-white/5 p-10 ring-1 ring-white/10 backdrop-blur-xl">
              <h3 className="mb-8 text-3xl font-semibold text-white">
                Saturday, October 18
              </h3>
              <div className="space-y-5">
                {[
                  { time: "9:00 AM", event: "Doors open for hackers" },
                  { time: "11:00 AM", event: "Welcome Kick-Off" },
                  { time: "1:00 PM", event: "Lunch" },
                  { time: "7:00 PM", event: "Dinner" },
                  {
                    time: "10:00 PM",
                    event: "Doors close (overnight stay, no re-entry)",
                  },
                ].map((item) => (
                  <div
                    key={item.time}
                    className="flex items-center gap-6 border-l-2 border-white/20 pl-6"
                  >
                    <span className="min-w-[100px] font-mono text-sm font-medium text-white/60">
                      {item.time}
                    </span>
                    <span className="text-lg text-white/80">{item.event}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Sunday */}
            <div className="rounded-3xl bg-white/5 p-10 ring-1 ring-white/10 backdrop-blur-xl">
              <h3 className="mb-8 text-3xl font-semibold text-white">
                Sunday, October 19
              </h3>
              <div className="space-y-5">
                {[
                  { time: "9:00 AM", event: "Doors open & breakfast provided" },
                  {
                    time: "12:00 PM",
                    event: "Hacking stops & submission due",
                    highlight: true,
                  },
                  { time: "12:15 PM", event: "First round judging" },
                  { time: "1:00 PM", event: "Lunch" },
                  { time: "2:00 PM", event: "Finalists announced & demos" },
                  {
                    time: "3:15 PM",
                    event: "Winners announced & closing keynote",
                    highlight: true,
                  },
                  { time: "5:00 PM", event: "Doors close" },
                ].map((item) => (
                  <div
                    key={item.time}
                    className={`flex items-center gap-6 border-l-2 pl-6 ${
                      item.highlight ? "border-blue-500" : "border-white/20"
                    }`}
                  >
                    <span className="min-w-[100px] font-mono text-sm font-medium text-white/60">
                      {item.time}
                    </span>
                    <span
                      className={
                        item.highlight
                          ? "text-lg font-medium text-blue-400"
                          : "text-lg text-white/80"
                      }
                    >
                      {item.event}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Prizes Section */}
      <section className="relative bg-black py-28">
        <div className="container mx-auto px-6 lg:px-8">
          <h2 className="mb-20 text-center text-5xl font-semibold tracking-tight text-white sm:text-6xl">
            Prizes
          </h2>

          <div className="mx-auto grid max-w-7xl gap-8 sm:grid-cols-3">
            {[
              {
                place: "1st Place",
                cash: "$3,000",
                credits: "$25,000 Gemini Credits",
                bonus: "$750 Fetch Compute",
                gradient: "from-yellow-400 to-yellow-500",
                ringColor: "ring-yellow-500/20",
                bgColor: "bg-yellow-500/5",
              },
              {
                place: "2nd Place",
                cash: "$2,000",
                credits: "$15,000 Gemini Credits",
                bonus: "$500 Fetch Compute",
                gradient: "from-zinc-300 to-zinc-400",
                ringColor: "ring-zinc-400/20",
                bgColor: "bg-zinc-400/5",
              },
              {
                place: "3rd Place",
                cash: "$1,000",
                credits: "$10,000 Gemini Credits",
                bonus: "$250 Fetch Compute",
                gradient: "from-orange-600 to-orange-700",
                ringColor: "ring-orange-600/20",
                bgColor: "bg-orange-600/5",
              },
            ].map((prize) => (
              <div
                key={prize.place}
                className={`group relative overflow-hidden rounded-3xl ${prize.bgColor} p-10 ring-1 backdrop-blur-xl ${prize.ringColor} transition-all duration-500 hover:scale-105`}
              >
                <div
                  className={`mb-6 inline-block rounded-full bg-gradient-to-r ${prize.gradient} px-6 py-2.5 text-sm font-semibold text-black shadow-lg`}
                >
                  {prize.place}
                </div>

                <div className="space-y-4">
                  <div className="text-5xl font-semibold text-white">
                    {prize.cash}
                  </div>
                  <div className="text-lg text-white/70">{prize.credits}</div>
                  <div className="text-lg text-white/70">{prize.bonus}</div>
                  <div className="mt-6 border-t border-white/10 pt-6 text-sm text-white/50">
                    + 30s presentation on TEDAI Stage
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center">
            <div className="inline-block rounded-3xl bg-blue-600/10 px-10 py-6 ring-1 ring-blue-500/20">
              <p className="mb-2 text-2xl font-semibold text-blue-400">
                🚁 Special Prize: Best Use of Fetch AI
              </p>
              <p className="text-lg text-white/70">
                San Francisco Helicopter Experience
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative border-t border-white/10 bg-zinc-950 py-16">
        <div className="container mx-auto px-6 text-center lg:px-8">
          <div className="mb-6 text-3xl font-semibold">
            <span className="bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent">
              Team
            </span>
          </div>
          <p className="text-lg text-white/60">
            Google Gemini Hackathon 2 • October 18-19, 2025
          </p>
          <p className="mt-3 text-sm text-white/40">
            Building with passion, creating with purpose
          </p>
        </div>
      </footer>
    </main>
  );
}
