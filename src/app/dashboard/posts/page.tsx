import { FileText } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { GeneratorGuidance } from "@/components/dashboard/generator-guidance";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/input";

export default function PostsPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Write with PostMitra"
        title="Post Content Assistant"
        description="Plan the format and voice for your next social post. AI writing is not connected in this phase."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <span className="rounded-xl bg-sky-50 p-3 text-sky-700">
              <FileText size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display font-bold text-ink">What do you want to write?</h2>
              <p className="text-xs leading-5 text-muted">Choose a format and describe your post.</p>
            </div>
          </div>
          <form className="space-y-5">
            <label className="block text-sm font-semibold text-ink">
              Content format
              <Select className="mt-2" defaultValue="Instagram caption">
                <option>Instagram caption</option>
                <option>Instagram story</option>
                <option>Carousel (multiple slides)</option>
                <option>Promotional post</option>
                <option>Product description</option>
              </Select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              Describe your content
              <Textarea className="mt-2 min-h-36" placeholder="For example, a new collection of handmade kurtis with an opening-week offer..." />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-ink">
                Language
                <Select className="mt-2" defaultValue="Malayalam">
                  <option>Malayalam</option><option>Manglish</option><option>English</option>
                </Select>
              </label>
              <label className="block text-sm font-semibold text-ink">
                Tone
                <Select className="mt-2" defaultValue="Friendly">
                  <option>Friendly</option><option>Trendy</option><option>Professional</option><option>Luxury</option><option>Funny</option>
                </Select>
              </label>
            </div>
            <Button className="w-full" disabled>
              Draft post content
            </Button>
            <p className="text-center text-xs text-muted">AI generation is not connected in this phase.</p>
          </form>
        </Card>
        <GeneratorGuidance
          title="Keep your voice in mind"
          points={[
            "Lead with the most useful detail.",
            "Write for one clear audience.",
            "Make your call to action specific.",
            "Review the copy before publishing.",
          ]}
          tip="Use the preview form to plan content. Nothing is submitted or saved in this phase."
        />
      </div>
    </DashboardShell>
  );
}
