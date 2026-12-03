import Link from "next/link";
import { Aperture, ArrowRight, Sparkles } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F7FC] px-5">
      <div className="max-w-xl text-center">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-200"><Aperture size={27}/></div>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-brand-600">AI content studio</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink md:text-5xl">Meet <span className="text-brand-600">PostMitra.</span></h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-muted">Your creative sidekick for reels, social posts and AI-powered posters.</p>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
        >
          Open dashboard <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <p className="mt-8 flex items-center justify-center gap-1.5 text-[11px] text-slate-400"><Sparkles size={12}/> MVP preview · Demo data only</p>
      </div>
    </main>
  );
}
