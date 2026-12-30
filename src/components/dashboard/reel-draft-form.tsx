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

export function ReelDraftForm({ creationId, initialPayload = {} }: Props) {
  const [category, setCategory] = useState(typeof initialPayload.category === "string" ? initialPayload.category : "");
  const [topic, setTopic] = useState(typeof initialPayload.topic === "string" ? initialPayload.topic : "");
  const [language, setLanguage] = useState(typeof initialPayload.language === "string" ? initialPayload.language : "Malayalam");
  const [tone, setTone] = useState(typeof initialPayload.tone === "string" ? initialPayload.tone : "Trendy");
  const [duration, setDuration] = useState(typeof initialPayload.duration === "string" ? initialPayload.duration : "30 seconds");
  const [ideaCount, setIdeaCount] = useState(typeof initialPayload.ideaCount === "string" ? initialPayload.ideaCount : "5 ideas");
  return (
    <form className="space-y-5" onSubmit={(event) => event.preventDefault()}>
      <label className="block text-sm font-semibold text-ink">Business category
        <Select className="mt-2" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="" disabled>Select a category</option>
          <option>Boutique / Fashion</option><option>Food / Restaurant</option><option>Fitness / Gym</option>
          <option>Beauty / Salon</option><option>Creator / Personal brand</option><option>Other</option>
        </Select>
      </label>
      <label className="block text-sm font-semibold text-ink">What is your reel about?
        <Textarea className="mt-2" value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="For example, launching a new summer collection..." maxLength={2000} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-ink">Language<Select className="mt-2" value={language} onChange={(event) => setLanguage(event.target.value)}><option>Malayalam</option><option>Manglish</option><option>English</option></Select></label>
        <label className="block text-sm font-semibold text-ink">Tone<Select className="mt-2" value={tone} onChange={(event) => setTone(event.target.value)}><option>Trendy</option><option>Funny</option><option>Emotional</option><option>Professional</option><option>Luxury</option></Select></label>
        <label className="block text-sm font-semibold text-ink">Duration<Select className="mt-2" value={duration} onChange={(event) => setDuration(event.target.value)}><option>15 seconds</option><option>30 seconds</option><option>45 seconds</option><option>60 seconds</option></Select></label>
        <label className="block text-sm font-semibold text-ink">Number of ideas<Select className="mt-2" value={ideaCount} onChange={(event) => setIdeaCount(event.target.value)}><option>3 ideas</option><option>5 ideas</option><option>10 ideas</option></Select></label>
      </div>
      <SaveDraftButton creationId={creationId} type="reel" title={topic.trim() || "Untitled reel idea"} payload={{ category, topic, language, tone, duration, ideaCount }}>{creationId ? "Update reel draft" : "Save reel draft"}</SaveDraftButton>
      <Button className="w-full" disabled>Generate reel ideas</Button>
      <p className="text-center text-xs text-muted">AI generation is not connected. Drafts are saved locally.</p>
    </form>
  );
}
