import { FileText } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { GeneratorGuidance } from "@/components/dashboard/generator-guidance";
import { PostDraftForm } from "@/components/dashboard/post-draft-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default function PostsPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Write with PostMitra"
        title="Post Content Assistant"
        description="Generate, edit, and save social copy for Instagram, Facebook, or LinkedIn."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <span className="rounded-xl bg-sky-50 p-3 text-sky-700"><FileText size={20} aria-hidden="true" /></span>
            <div>
              <h2 className="font-display font-bold text-ink">What do you want to write?</h2>
              <p className="text-xs leading-5 text-muted">Choose a format and describe your post.</p>
            </div>
          </div>
          <PostDraftForm />
        </Card>
        <GeneratorGuidance
          title="Keep your voice in mind"
          points={["Lead with the most useful detail.", "Write for one clear audience.", "Make your call to action specific.", "Review the copy before publishing."]}
          tip="Use the AI assistance section to generate variations, then edit the copy before saving."
        />
      </div>
    </DashboardShell>
  );
}
