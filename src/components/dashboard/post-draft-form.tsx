"use client";

import { useState } from "react";
import { Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SaveDraftButton } from "./save-draft-button";
import { MediaBrowser } from "./media-browser";
import { DraftAIGenerator } from "./draft-ai-generator";

type Props = {
  creationId?: string;
  initialPayload?: Record<string, unknown>;
  initialMediaIds?: string[];
};

export function PostDraftForm({ creationId, initialPayload = {}, initialMediaIds = [] }: Props) {
  const [format, setFormat] = useState(typeof initialPayload.format === "string" ? initialPayload.format : "Instagram caption");
  const [topic, setTopic] = useState(typeof initialPayload.topic === "string" ? initialPayload.topic : "");
  const [language, setLanguage] = useState(typeof initialPayload.language === "string" ? initialPayload.language : "Malayalam");
  const [tone, setTone] = useState(typeof initialPayload.tone === "string" ? initialPayload.tone : "Friendly");
  const [mediaIds, setMediaIds] = useState(initialMediaIds);
  const [platform, setPlatform] = useState(() => parsePlatform(initialPayload.platform));
  const aiTone = tone === "Professional" || tone === "Promotional" || tone === "Informative" || tone === "Engaging" || tone === "Creative"
    ? tone
    : tone === "Luxury" ? "Promotional" : tone === "Trendy" || tone === "Funny" ? "Creative" : "Friendly";
  return (
    <form className="space-y-5" onSubmit={(event) => event.preventDefault()}>
      <label className="block text-sm font-semibold text-ink">Content format
        <Select className="mt-2" value={format} onChange={(event) => setFormat(event.target.value)}>
          <option>Instagram caption</option><option>Instagram story</option><option>Carousel (multiple slides)</option><option>Promotional post</option><option>Product description</option>
        </Select>
      </label>
      <label className="block text-sm font-semibold text-ink">Platform
      <Select className="mt-2" value={platform} onChange={(event) => setPlatform(parsePlatform(event.target.value))}>
        <option value="Instagram">Instagram</option><option value="Facebook">Facebook</option><option value="LinkedIn">LinkedIn</option>
      </Select>
      </label>
      <label className="block text-sm font-semibold text-ink">Describe your content
        <Textarea className="mt-2 min-h-36" value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="For example, a new collection of handmade kurtis with an opening-week offer..." maxLength={4000} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-ink">Language<Select className="mt-2" value={language} onChange={(event) => setLanguage(event.target.value)}><option>Malayalam</option><option>Manglish</option><option>English</option></Select></label>
        <label className="block text-sm font-semibold text-ink">Tone<Select className="mt-2" value={tone} onChange={(event) => setTone(event.target.value)}><option>Friendly</option><option>Trendy</option><option>Professional</option><option>Luxury</option><option>Funny</option></Select></label>
      </div>
      <DraftAIGenerator
        prompt={topic}
        platform={platform}
        tone={aiTone}
        variations={3}
        actionLabel="Generate post copy"
        onUse={setTopic}
      />
      <MediaBrowser compact selectedIds={mediaIds} onSelectionChange={setMediaIds} />
      <SaveDraftButton creationId={creationId} type="post" title={topic.trim().slice(0, 160) || "Untitled post draft"} payload={{ format, topic, language, tone, platform }} mediaIds={mediaIds}>{creationId ? "Update post draft" : "Save post draft"}</SaveDraftButton>
    </form>
  );
}

function parsePlatform(value: unknown): "General" | "Instagram" | "Facebook" | "LinkedIn" {
  return value === "General" || value === "Facebook" || value === "LinkedIn" || value === "Instagram"
    ? value
    : "Instagram";
}
