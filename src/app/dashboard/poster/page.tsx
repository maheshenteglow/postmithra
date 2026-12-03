import { ImagePlus } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { GeneratorGuidance } from "@/components/dashboard/generator-guidance";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export default function PosterPage() {
  return (
    <DashboardShell>
      <PageHeader
        eyebrow="Design with PostMitra"
        title="AI Poster Generator"
        description="Set up the details for a promotional creative. Image generation and uploads are not connected in this phase."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <span className="rounded-xl bg-amber-50 p-3 text-amber-700">
              <ImagePlus size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display font-bold text-ink">Set up your poster</h2>
              <p className="text-xs leading-5 text-muted">Choose a format and add campaign details.</p>
            </div>
          </div>
          <form className="space-y-5">
            <label className="block text-sm font-semibold text-ink">
              Poster type
              <Select className="mt-2" defaultValue="Product promotion">
                <option>Product promotion</option><option>Sale / Offer</option><option>Festival greeting</option><option>New launch</option><option>Event announcement</option>
              </Select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              Main heading
              <Input className="mt-2" placeholder="For example, New collection arrived" />
            </label>
            <label className="block text-sm font-semibold text-ink">
              Supporting text
              <Input className="mt-2" placeholder="Add an offer, date, or short description" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-ink">
                Language
                <Select className="mt-2" defaultValue="English">
                  <option>English</option><option>Malayalam</option><option>Manglish</option>
                </Select>
              </label>
              <label className="block text-sm font-semibold text-ink">
                Format
                <Select className="mt-2" defaultValue="Instagram post · 1:1">
                  <option>Instagram post · 1:1</option><option>Instagram portrait · 4:5</option><option>Story · 9:16</option>
                </Select>
              </label>
            </div>
            <div className="rounded-xl border border-dashed border-brand-200 bg-brand-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">Product photo or logo</p>
                <Badge variant="muted">Uploads coming later</Badge>
              </div>
              <p className="mt-1 text-xs leading-5 text-muted">File selection is not available in this foundation phase.</p>
            </div>
            <Button className="w-full" disabled>
              Generate poster
            </Button>
            <p className="text-center text-xs text-muted">AI generation is not connected in this phase.</p>
          </form>
        </Card>
        <GeneratorGuidance
          title="Poster design tips"
          points={[
            "Keep the main heading short and clear.",
            "Use one primary offer or message.",
            "Choose a format for your intended channel.",
            "Check wording and dates before sharing.",
          ]}
          tip="The form is a visual preview only; it does not create, upload, or save artwork."
          icon={ImagePlus}
        />
      </div>
    </DashboardShell>
  );
}
