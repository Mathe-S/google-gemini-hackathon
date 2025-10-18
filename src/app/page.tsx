export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-amber-950">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(16,185,129,0.1),transparent_50%),radial-gradient(circle_at_70%_50%,rgba(251,191,36,0.1),transparent_50%)]" />

        <div className="relative container mx-auto px-4 py-20 sm:py-32">
          <div className="text-center">
            <div className="mb-6 inline-block rounded-full border border-amber-500/30 bg-amber-500/10 px-6 py-2 text-sm font-medium text-amber-300">
              Google Gemini Hackathon 2025
            </div>

            <h1 className="mb-6 bg-gradient-to-r from-emerald-400 via-amber-300 to-emerald-400 bg-clip-text text-5xl font-extrabold tracking-tight text-transparent sm:text-7xl">
              Building the Future
              <br />
              <span className="text-amber-300">with Multimodal AI</span>
            </h1>

            <p className="mx-auto mb-12 max-w-2xl text-xl text-slate-300 sm:text-2xl">
              Team of three passionate developers creating innovative multimodal
              agents powered by Google Gemini
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <div className="rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-6 py-3 text-emerald-300">
                <div className="text-sm font-medium">Event Date</div>
                <div className="text-lg font-bold">Oct 18-19, 2025</div>
              </div>
              <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-6 py-3 text-amber-300">
                <div className="text-sm font-medium">Submission Due</div>
                <div className="text-lg font-bold">Oct 19, 12:00 PM</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="relative py-20">
        <div className="container mx-auto px-4">
          <h2 className="mb-12 text-center text-4xl font-bold text-amber-300">
            Meet the Team
          </h2>

          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 sm:grid-cols-3">
            {[
              { name: "Artem", role: "Developer" },
              { name: "Oleg", role: "Developer" },
              { name: "Mathe", role: "Developer" },
            ].map((member) => (
              <div
                key={member.name}
                className="group relative overflow-hidden rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-900/40 to-slate-900/40 p-8 backdrop-blur-sm transition-all hover:border-amber-500/50 hover:shadow-2xl hover:shadow-amber-500/20"
              >
                <div className="absolute -top-8 -right-8 h-32 w-32 rounded-full bg-gradient-to-br from-emerald-500/20 to-amber-500/20 blur-2xl transition-all group-hover:scale-150" />

                <div className="relative">
                  <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-amber-500 text-3xl font-bold text-slate-900">
                    {member.name[0]}
                  </div>
                  <h3 className="mb-2 text-2xl font-bold text-white">
                    {member.name}
                  </h3>
                  <p className="text-emerald-300">{member.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Challenge Section */}
      <section className="relative py-20">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-4xl">
            <h2 className="mb-12 text-center text-4xl font-bold text-amber-300">
              The Challenge
            </h2>

            <div className="space-y-6">
              <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-900/30 to-slate-900/30 p-8 backdrop-blur-sm">
                <h3 className="mb-4 flex items-center gap-3 text-2xl font-bold text-emerald-300">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20">
                    🎯
                  </span>
                  Multimodal Agents
                </h3>
                <p className="text-lg leading-relaxed text-slate-300">
                  Develop innovative solutions using{" "}
                  <strong className="text-amber-300">Google Gemini</strong> as
                  the foundation. Create new tools, apps, or services that layer
                  additional functionality, integrations, or experiences on top
                  of one of the most advanced multimodal AI systems available.
                </p>
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                <div className="rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-900/30 to-slate-900/30 p-6 backdrop-blur-sm">
                  <h4 className="mb-3 text-xl font-bold text-amber-300">
                    Open Source
                  </h4>
                  <p className="text-slate-300">
                    Everything must be fully open source under an approved
                    license
                  </p>
                </div>

                <div className="rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-900/30 to-slate-900/30 p-6 backdrop-blur-sm">
                  <h4 className="mb-3 text-xl font-bold text-amber-300">
                    New Work Only
                  </h4>
                  <p className="text-slate-300">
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
      <section className="relative py-20">
        <div className="container mx-auto px-4">
          <h2 className="mb-12 text-center text-4xl font-bold text-amber-300">
            Event Schedule
          </h2>

          <div className="mx-auto max-w-4xl space-y-8">
            {/* Saturday */}
            <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-900/30 to-slate-900/30 p-8 backdrop-blur-sm">
              <h3 className="mb-6 text-2xl font-bold text-emerald-300">
                Saturday, October 18
              </h3>
              <div className="space-y-4">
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
                    className="flex items-center gap-4 border-l-4 border-emerald-500/50 pl-4"
                  >
                    <span className="font-mono text-sm font-bold text-amber-300">
                      {item.time}
                    </span>
                    <span className="text-slate-300">{item.event}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Sunday */}
            <div className="rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-900/30 to-slate-900/30 p-8 backdrop-blur-sm">
              <h3 className="mb-6 text-2xl font-bold text-amber-300">
                Sunday, October 19
              </h3>
              <div className="space-y-4">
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
                    className={`flex items-center gap-4 border-l-4 pl-4 ${
                      item.highlight
                        ? "border-amber-500"
                        : "border-amber-500/50"
                    }`}
                  >
                    <span className="font-mono text-sm font-bold text-emerald-300">
                      {item.time}
                    </span>
                    <span
                      className={
                        item.highlight
                          ? "font-semibold text-amber-300"
                          : "text-slate-300"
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
      <section className="relative py-20">
        <div className="container mx-auto px-4">
          <h2 className="mb-12 text-center text-4xl font-bold text-amber-300">
            Prizes
          </h2>

          <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-3">
            {[
              {
                place: "1st Place",
                cash: "$3,000",
                credits: "$25,000 Gemini Credits",
                bonus: "$750 Fetch Compute",
                gradient: "from-amber-500 to-yellow-500",
              },
              {
                place: "2nd Place",
                cash: "$2,000",
                credits: "$15,000 Gemini Credits",
                bonus: "$500 Fetch Compute",
                gradient: "from-slate-400 to-slate-300",
              },
              {
                place: "3rd Place",
                cash: "$1,000",
                credits: "$10,000 Gemini Credits",
                bonus: "$250 Fetch Compute",
                gradient: "from-amber-700 to-amber-600",
              },
            ].map((prize) => (
              <div
                key={prize.place}
                className="group relative overflow-hidden rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-900/40 to-slate-900/40 p-8 backdrop-blur-sm transition-all hover:border-amber-500/50 hover:shadow-2xl hover:shadow-amber-500/20"
              >
                <div
                  className={`mb-4 inline-block rounded-lg bg-gradient-to-r ${prize.gradient} px-4 py-2 text-sm font-bold text-slate-900`}
                >
                  {prize.place}
                </div>

                <div className="space-y-3">
                  <div className="text-3xl font-bold text-white">
                    {prize.cash}
                  </div>
                  <div className="text-emerald-300">{prize.credits}</div>
                  <div className="text-amber-300">{prize.bonus}</div>
                  <div className="mt-4 border-t border-emerald-500/30 pt-4 text-sm text-slate-400">
                    + 30s presentation on TEDAI Stage
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 text-center">
            <div className="inline-block rounded-xl border border-amber-500/50 bg-gradient-to-r from-amber-500/20 to-emerald-500/20 px-8 py-4">
              <p className="text-lg font-bold text-amber-300">
                🚁 Special Prize: Best Use of Fetch AI
              </p>
              <p className="text-slate-300">
                San Francisco Helicopter Experience
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative border-t border-emerald-500/30 py-12">
        <div className="container mx-auto px-4 text-center">
          <div className="mb-4 text-2xl font-bold">
            <span className="bg-gradient-to-r from-emerald-400 to-amber-400 bg-clip-text text-transparent">
              Team Gemini Innovators
            </span>
          </div>
          <p className="text-slate-400">
            Google Gemini Hackathon 2 • October 18-19, 2025
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Building with passion, creating with purpose
          </p>
        </div>
      </footer>
    </main>
  );
}
