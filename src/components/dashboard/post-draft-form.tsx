"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SaveDraftButton } from "./save-draft-button";

type Props = {
  creationId?: string;
  initialPayload?: Record<string, unknown>;
};

export function PostDraftForm({ creationId, initialPayload = {} }: Props) {
  const [format, setFormat] = useState(typeof initialPayload.format === "string" ? initialPayload.format : "Instagram caption");
  const [topic, setTopic] = useState(typeof initialPayload.topic === "string" ? initialPayload.topic : "");
  const [language, setLanguage] = useState(typeof initialPayload.language === "string" ? initialPayload.language : "Malayalam");
  const [tone, setTone] = useState(typeof initialPayload.tone === "string" ? initialPayload.tone : "Friendly");
  return (
    <form className="space-y-5" onSubmit={(event) => event.preventDefault()}>
      <label className="block text-sm font-semibold text-ink">Content format
        <Select className="mt-2" value={format} onChange={(event) => setFormat(event.target.value)}>
          <option>Instagram caption</option><option>Instagram story</option><option>Carousel (multiple slides)</option><option>Promotional post</option><option>Product description</option>
        </Select>
      </label>
      <label className="block text-sm font-semibold text-ink">Describe your content
        <Textarea className="mt-2 min-h-36" value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="For example, a new collection of handmade kurtis with an opening-week offer..." maxLength={4000} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-ink">Language<Select className="mt-2" value={language} onChange={(event) => setLanguage(event.target.value)}><option>Malayalam</option><option>Manglish</option><option>English</option></Select></label>
        <label className="block text-sm font-semibold text-ink">Tone<Select className="mt-2" value={tone} onChange={(event) => setTone(event.target.value)}><option>Friendly</option><option>Trendy</option><option>Professional</option><option>Luxury</option><option>Funny</option></Select></label>
      </div>
      <SaveDraftButton creationId={creationId} type="post" title={topic.trim() || "Untitled post draft"} payload={{ format, topic, language, tone }}>{creationId ? "Update post draft" : "Save post draft"}</SaveDraftButton>
      <Button className="w-full" disabled>Draft post content</Button>
      <p className="text-center text-xs text-muted">AI generation is not connected. Drafts are saved locally.</p>
    </form>
  );
}
