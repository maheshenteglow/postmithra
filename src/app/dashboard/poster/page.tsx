import { ImagePlus } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { GeneratorGuidance } from "@/components/dashboard/generator-guidance";
import { PosterDraftForm } from "@/components/dashboard/poster-draft-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default function PosterPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Design with PostMitra"
        title="Poster Draft Brief"
        description="Save campaign details or open Poster Designer to create and export the artwork."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <span className="rounded-xl bg-amber-50 p-3 text-amber-700"><ImagePlus size={20} aria-hidden="true" /></span>
            <div>
              <h2 className="font-display font-bold text-ink">Set up your poster</h2>
              <p className="text-xs leading-5 text-muted">Choose a format and add campaign details.</p>
            </div>
          </div>
          <PosterDraftForm />
        </Card>
        <GeneratorGuidance
          title="Poster design tips"
          points={["Keep the main heading short and clear.", "Use one primary offer or message.", "Choose a format for your intended channel.", "Check wording and dates before sharing."]}
          tip="Use Poster Designer to build a live canvas, export a PNG or JPG, and attach it to a saved draft."
          icon={ImagePlus}
        />
      </div>
    </DashboardShell>
  );
}
