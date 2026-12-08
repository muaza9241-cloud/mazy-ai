import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Mic, ShieldCheck, Sparkles, SlidersHorizontal, FileCheck2 } from "lucide-react";
import { getServerSession } from "@/lib/auth/session";

export default async function LandingPage() {
  const session = await getServerSession().catch(() => null);
  const isSignedIn = Boolean(session?.user);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#070b14]">
      {/* Ambient backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[540px] w-[780px] -translate-x-1/2 rounded-full bg-indigo-600/15 blur-[140px]" />
        <div className="absolute bottom-0 right-0 h-[360px] w-[480px] rounded-full bg-emerald-500/10 blur-[130px]" />
      </div>

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 font-bold text-white shadow-lg shadow-indigo-500/25">
            M
          </span>
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold tracking-tight text-white">
              Mazy
            </span>
            <span className="rounded-full border border-indigo-400/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
              AI Coach
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-3">
          {isSignedIn ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
            >
              Open Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:text-white"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-400"
              >
                Start practicing
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 pb-24 pt-10 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/70 px-3.5 py-1.5 text-xs font-medium text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              Built for university technical &amp; internship interviews
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl lg:leading-[1.08]">
              Practice thinking out loud with{" "}
              <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-emerald-300 bg-clip-text text-transparent">
                Mazy
              </span>
              .
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Real-time voice interviews you can interrupt naturally, tailored to
              your pace. Switch between supportive{" "}
              <strong className="text-white">Prep</strong>, realistic{" "}
              <strong className="text-white">Mock</strong>, and high-bar{" "}
              <strong className="text-white">Tough</strong> modes—then review
              your saved transcript and structured rubric scorecard.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href={isSignedIn ? "/dashboard" : "/signup"}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-500/25 transition hover:bg-indigo-400"
              >
                {isSignedIn ? "Launch Interview Studio" : "Create Free Account"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
              >
                Sign in to existing session
              </Link>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
                <Mic className="mb-2.5 h-5 w-5 text-indigo-400" />
                <h2 className="text-sm font-semibold text-white">
                  Natural Barge-In
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Interrupt Mazy mid-sentence anytime with automatic browser VAD
                  detection.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
                <SlidersHorizontal className="mb-2.5 h-5 w-5 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">
                  3 Modes &amp; Depth
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Dial in Prep, Mock, or Tough intensity plus Short, Standard,
                  or Deep answers.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
                <FileCheck2 className="mb-2.5 h-5 w-5 text-amber-400" />
                <h2 className="text-sm font-semibold text-white">
                  Saved Rubric Reports
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Every interview saves transcripts and 5-axis scores to your
                  history.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-sm rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900/95 to-slate-950 p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Mazy
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  AI Interviewer
                </span>
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900">
                <Image
                  src="/images/mazy-avatar.jpg"
                  alt="Mazy, AI technical interviewer portrait"
                  width={512}
                  height={512}
                  priority
                  className="aspect-square w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-transparent p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-200">
                      &ldquo;Walk me through the time complexity trade-offs of
                      your solution.&rdquo;
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs text-slate-400">
                <span>Transparent AI Coach Persona</span>
                <span className="font-mono text-indigo-300">Phase 1 MVP</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
