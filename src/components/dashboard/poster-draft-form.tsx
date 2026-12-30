"use client";

import { useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SaveDraftButton } from "./save-draft-button";
import { MediaBrowser } from "./media-browser";

type Props = {
  creationId?: string;
  initialPayload?: Record<string, unknown>;
  initialMediaIds?: string[];
};

export function PosterDraftForm({ creationId, initialPayload = {}, initialMediaIds = [] }: Props) {
  const [posterType, setPosterType] = useState(typeof initialPayload.posterType === "string" ? initialPayload.posterType : "Product promotion");
  const [heading, setHeading] = useState(typeof initialPayload.heading === "string" ? initialPayload.heading : "");
  const [supportingText, setSupportingText] = useState(typeof initialPayload.supportingText === "string" ? initialPayload.supportingText : "");
  const [language, setLanguage] = useState(typeof initialPayload.language === "string" ? initialPayload.language : "English");
  const [format, setFormat] = useState(typeof initialPayload.format === "string" ? initialPayload.format : "Instagram post · 1:1");
  const [mediaIds, setMediaIds] = useState(initialMediaIds);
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
      <MediaBrowser compact selectedIds={mediaIds} onSelectionChange={setMediaIds} />
      <SaveDraftButton
        creationId={creationId}
        type="poster"
        title={heading.trim() || "Untitled poster"}
        payload={{ ...initialPayload, posterType, heading, supportingText, language, format }}
        mediaIds={mediaIds}
      >
        {creationId ? "Update poster draft" : "Save poster draft"}
      </SaveDraftButton>
      <Link
        className="flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
        href={creationId ? `/dashboard/poster-designer?creationId=${encodeURIComponent(creationId)}` : "/dashboard/poster-designer"}
      >
        Open Poster Designer
      </Link>
      <p className="text-center text-xs text-muted">Save a brief here, or use Poster Designer to create and export artwork.</p>
    </form>
  );
}
