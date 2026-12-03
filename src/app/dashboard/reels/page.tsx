import { Clapperboard } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { GeneratorGuidance } from "@/components/dashboard/generator-guidance";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/input";

export default function ReelsPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Create with PostMitra"
        title="Reel Idea Generator"
        description="Shape a topic into a short-form video brief. Generation will be added in a later phase."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <span className="rounded-xl bg-violet-50 p-3 text-violet-700">
              <Clapperboard size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display font-bold text-ink">Tell us what you are creating</h2>
              <p className="text-xs leading-5 text-muted">Add a few details to outline your idea.</p>
            </div>
          </div>
          <form className="space-y-5">
            <label className="block text-sm font-semibold text-ink">
              Business category
              <Select className="mt-2" defaultValue="">
                <option value="" disabled>Select a category</option>
                <option>Boutique / Fashion</option>
                <option>Food / Restaurant</option>
                <option>Fitness / Gym</option>
                <option>Beauty / Salon</option>
                <option>Creator / Personal brand</option>
                <option>Other</option>
              </Select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              What is your reel about?
              <Textarea className="mt-2" placeholder="For example, launching a new summer collection..." />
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
                <Select className="mt-2" defaultValue="Trendy">
                  <option>Trendy</option><option>Funny</option><option>Emotional</option><option>Professional</option><option>Luxury</option>
                </Select>
              </label>
              <label className="block text-sm font-semibold text-ink">
                Duration
                <Select className="mt-2" defaultValue="30 seconds">
                  <option>15 seconds</option><option>30 seconds</option><option>45 seconds</option><option>60 seconds</option>
                </Select>
              </label>
              <label className="block text-sm font-semibold text-ink">
                Number of ideas
                <Select className="mt-2" defaultValue="5 ideas">
                  <option>3 ideas</option><option>5 ideas</option><option>10 ideas</option>
                </Select>
              </label>
            </div>
            <Button className="w-full" disabled>
              Generate reel ideas
            </Button>
            <p className="text-center text-xs text-muted">AI generation is not connected in this phase.</p>
          </form>
        </Card>
        <GeneratorGuidance
          title="A clear brief helps"
          points={[
            "Choose a specific product or moment.",
            "Mention who you want to reach.",
            "Include a key detail or call to action.",
            "Keep the video format in mind.",
          ]}
          tip="Example: Show how our new linen shirts can be styled for a weekend brunch."
        />
      </div>
    </DashboardShell>
  );
}
