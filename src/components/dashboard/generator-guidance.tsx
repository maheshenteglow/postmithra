import type { LucideIcon } from "lucide-react";
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

type GeneratorGuidanceProps = {
  title: string;
  points: string[];
  tip?: string;
  icon?: LucideIcon;
};

export function GeneratorGuidance({
  title,
  points,
  tip,
  icon: Icon = Sparkles,
}: GeneratorGuidanceProps) {
  return (
    <Card className="h-fit bg-gradient-to-b from-brand-50/80 to-white p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-700 shadow-card">
          <Icon size={19} aria-hidden="true" />
        </span>
        <Badge variant="muted">Guidance</Badge>
      </div>
      <h2 className="font-display font-bold text-ink">{title}</h2>
      <ul className="mt-4 space-y-3 text-sm text-slate-600">
        {points.map((point) => (
          <li key={point} className="flex gap-2">
            <span className="text-brand-600" aria-hidden="true">✦</span>
            <span>{point}</span>
          </li>
        ))}
      </ul>
      {tip && (
        <p className="mt-6 rounded-xl border border-brand-100 bg-white p-3 text-xs leading-relaxed text-muted">
          {tip}
        </p>
      )}
      <p className="mt-4 text-xs leading-5 text-muted">
        Review your content and attachments before saving; drafts remain private to your account.
      </p>
    </Card>
  );
}
