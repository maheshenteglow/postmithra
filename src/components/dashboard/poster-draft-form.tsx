"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SaveDraftButton } from "./save-draft-button";

type Props = {
  creationId?: string;
  initialPayload?: Record<string, unknown>;
};

export function PosterDraftForm({ creationId, initialPayload = {} }: Props) {
  const [posterType, setPosterType] = useState(typeof initialPayload.posterType === "string" ? initialPayload.posterType : "Product promotion");
  const [heading, setHeading] = useState(typeof initialPayload.heading === "string" ? initialPayload.heading : "");
  const [supportingText, setSupportingText] = useState(typeof initialPayload.supportingText === "string" ? initialPayload.supportingText : "");
  const [language, setLanguage] = useState(typeof initialPayload.language === "string" ? initialPayload.language : "English");
  const [format, setFormat] = useState(typeof initialPayload.format === "string" ? initialPayload.format : "Instagram post · 1:1");
  return (
    <form className="space-y-5" onSubmit={(event) => event.preventDefault()}>
      <label className="block text-sm font-semibold text-ink">Poster type
        <Select className="mt-2" value={posterType} onChange={(event) => setPosterType(event.target.value)}>
          <option>Product promotion</option><option>Sale / Offer</option><option>Festival greeting</option><option>New launch</option><option>Event announcement</option>
        </Select>
      </label>
      <label className="block text-sm font-semibold text-ink">Main heading<Input className="mt-2" value={heading} onChange={(event) => setHeading(event.target.value)} placeholder="For example, New collection arrived" maxLength={160} /></label>
      <label className="block text-sm font-semibold text-ink">Supporting text<Input className="mt-2" value={supportingText} onChange={(event) => setSupportingText(event.target.value)} placeholder="Add an offer, date, or short description" maxLength={300} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-ink">Language<Select className="mt-2" value={language} onChange={(event) => setLanguage(event.target.value)}><option>English</option><option>Malayalam</option><option>Manglish</option></Select></label>
        <label className="block text-sm font-semibold text-ink">Format<Select className="mt-2" value={format} onChange={(event) => setFormat(event.target.value)}><option>Instagram post · 1:1</option><option>Instagram portrait · 4:5</option><option>Story · 9:16</option></Select></label>
      </div>
      <div className="rounded-xl border border-dashed border-brand-200 bg-brand-50/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-ink">Product photo or logo</p><Badge variant="muted">Uploads coming later</Badge></div>
        <p className="mt-1 text-xs leading-5 text-muted">File selection is not available in this phase.</p>
      </div>
      <SaveDraftButton creationId={creationId} type="poster" title={heading.trim() || "Untitled poster"} payload={{ posterType, heading, supportingText, language, format }}>{creationId ? "Update poster draft" : "Save poster draft"}</SaveDraftButton>
      <Button className="w-full" disabled>Generate poster</Button>
      <p className="text-center text-xs text-muted">AI generation and uploads are not connected. Drafts are saved locally.</p>
    </form>
  );
}
