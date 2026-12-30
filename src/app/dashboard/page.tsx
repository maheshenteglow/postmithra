import {
  Clapperboard, FileText, ImagePlus, Sparkles, ArrowRight,
  Clock3, TrendingUp, Zap,
} from "lucide-react";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { FeatureCard } from "@/components/dashboard/feature-card";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { getCreationMetrics, listCreations } from "@/lib/creations";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const metrics = getCreationMetrics(user.id);
  const recent = listCreations(user.id, { limit: 5 }).creations;
  const typeLabels = { reel: "Reel idea", post: "Post content", poster: "AI poster" };
  const typeStyles = {
    reel: "bg-violet-100 text-violet-700",
    post: "bg-sky-100 text-sky-700",
    poster: "bg-amber-100 text-amber-700",
  };

  return (
    <DashboardShell>
      <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#33216F] via-[#5A3DC5] to-[#8066F4] p-6 text-white shadow-soft sm:p-8 lg:p-9">
        <div className="pointer-events-none absolute -right-10 -top-28 h-72 w-72 rounded-full border-[42px] border-white/10"/>
        <div className="pointer-events-none absolute right-44 top-20 h-28 w-28 rounded-full bg-white/10 blur-2xl"/>
        <div className="relative max-w-[620px]">
          <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/90"><Sparkles size={12}/> Your AI content studio</span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-[38px]">Create something<br className="hidden sm:block"/> worth sharing.</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75">Turn your ideas into scroll-stopping reels, engaging posts and beautiful posters — all with a little help from AI.</p>
          <Link href="/dashboard/ai" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-xs font-bold text-brand-700 shadow-sm transition hover:bg-brand-50">Open AI Content Studio <ArrowRight size={15}/></Link>
        </div>
        <div className="absolute bottom-7 right-8 hidden items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-sm xl:flex">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15"><Zap size={18}/></div>
          <div><p className="text-[10px] text-white/70">Your creative sidekick</p><p className="text-xs font-bold">PostMitra AI</p></div>
        </div>
      </section>

      <section className="mt-7 grid gap-4 sm:grid-cols-3">
        <Card className="flex items-center gap-4 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Sparkles size={19}/></div>
          <div><p className="text-[11px] font-medium text-muted">Scheduled content</p><p className="font-display text-xl font-extrabold text-ink">{metrics.scheduled}</p></div>
          <Link href="/dashboard/calendar" className="ml-auto text-[10px] font-bold text-brand-700">Calendar</Link>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600"><FileText size={19}/></div>
          <div><p className="text-[11px] font-medium text-muted">Saved drafts</p><p className="font-display text-xl font-extrabold text-ink">{metrics.drafts}</p></div>
          <Link href="/dashboard/creations" className="ml-auto text-[10px] font-bold text-brand-700">View all</Link>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><TrendingUp size={19}/></div>
          <div><p className="text-[11px] font-medium text-muted">Next 7 days</p><p className="font-display text-xl font-extrabold text-ink">{metrics.upcoming}</p></div>
          <Badge variant="muted" className="ml-auto">Scheduled</Badge>
        </Card>
      </section>

      <section className="mt-9">
        <div className="mb-4 flex items-end justify-between">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-600">Make it happen</p><h2 className="mt-1 font-display text-xl font-extrabold tracking-tight text-ink">What would you like to create?</h2></div>
          <span className="hidden text-xs text-muted sm:block">Choose a tool to get started</span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <FeatureCard title="Reel Idea Generator" description="Find fresh ideas, hooks and ready-to-shoot scripts for your next reel." href="/dashboard/reels" icon={Clapperboard} iconBg="bg-violet-50" iconClass="text-violet-600"/>
          <FeatureCard title="Post Content Assistant" description="Write captions, stories, carousels and promotions that sound like you." href="/dashboard/posts" icon={FileText} iconBg="bg-sky-50" iconClass="text-sky-600"/>
          <FeatureCard title="Poster Designer" description="Design, preview, export, and save promotional posters with your uploaded images." href="/dashboard/poster-designer" icon={ImagePlus} iconBg="bg-amber-50" iconClass="text-amber-600" tag="New"/>
        </div>
      </section>

      <section className="mt-9">
        <div className="mb-4 flex items-center justify-between">
          <div><h2 className="font-display text-xl font-extrabold tracking-tight text-ink">Recent creations</h2><p className="mt-1 text-xs text-muted">Pick up where you left off</p></div>
          <Link href="/dashboard/creations"><Badge variant="muted">View library</Badge></Link>
        </div>
        <div className="pm-card overflow-hidden">
          {recent.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-bold text-ink">No saved drafts yet</p>
              <p className="mt-1 text-xs text-muted">Generate content, attach media, and save a draft to start your library.</p>
            </div>
          ) : recent.map((item, i) => (
            <Link key={item.id} href="/dashboard/creations" className={`flex items-center gap-3 px-4 py-4 md:px-5 ${i !== recent.length - 1 ? "border-b border-line" : ""}`}>
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${typeStyles[item.type]}`}><Clock3 size={17}/></div>
              <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-ink">{item.title}</p><p className="mt-1 text-[10px] text-muted">{typeLabels[item.type]} · {new Date(item.updatedAt).toLocaleDateString()}</p></div>
              <Badge variant="muted" className="hidden sm:inline-flex">{item.status === "scheduled" ? "Scheduled" : item.status === "archived" ? "Archived" : "Draft"}</Badge>
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-8 flex flex-col items-start justify-between gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 p-5 sm:flex-row sm:items-center">
        <div><p className="text-sm font-bold text-ink">A little structure makes content easier.</p><p className="mt-1 text-xs text-muted">Keep drafts and their uploaded images together as you refine your campaign.</p></div>
        <Link href="/dashboard/ai" className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-brand-200 bg-white px-3.5 py-2.5 text-xs font-bold text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100">Open AI Studio <ArrowRight size={14}/></Link>
      </div>
    </DashboardShell>
  );
}
