import { Clapperboard } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { GeneratorGuidance } from "@/components/dashboard/generator-guidance";
import { ReelDraftForm } from "@/components/dashboard/reel-draft-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default function ReelsPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Create with PostMitra"
        title="Reel Idea Generator"
        description="Generate reel script ideas from a brief, then edit and save your favorite."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <span className="rounded-xl bg-violet-50 p-3 text-violet-700"><Clapperboard size={20} aria-hidden="true" /></span>
            <div>
              <h2 className="font-display font-bold text-ink">Tell us what you are creating</h2>
              <p className="text-xs leading-5 text-muted">Add a few details to outline your idea.</p>
            </div>
          </div>
          <ReelDraftForm />
        </Card>
        <GeneratorGuidance
          title="A clear brief helps"
          points={["Choose a specific product or moment.", "Mention who you want to reach.", "Include a key detail or call to action.", "Keep the video format in mind."]}
          tip="Example: Show how our new linen shirts can be styled for a weekend brunch."
        />
      </div>
    </DashboardShell>
  );
}
