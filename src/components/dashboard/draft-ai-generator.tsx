"use client";

import { useState } from "react";
import { Copy, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  prompt: string;
  platform: "General" | "Instagram" | "Facebook" | "LinkedIn";
  tone: "Professional" | "Friendly" | "Promotional" | "Informative" | "Engaging" | "Creative";
  variations: number;
  actionLabel: string;
  onUse: (content: string) => void;
};

export function DraftAIGenerator({
  prompt,
  platform,
  tone,
  variations,
  actionLabel,
  onUse,
}: Props) {
  const [results, setResults] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function generate() {
    setLoading(true);
    setError("");
    setMessage("");
    setResults([]);
    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, platform, tone, length: "Medium", variations }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "AI generation failed.");
        return;
      }
      setResults(data.variations as string[]);
    } catch {
      setError("Unable to reach the AI service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copy(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setMessage("Generated content copied.");
    } catch {
      setError("Unable to copy the generated content.");
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-brand-100 bg-brand-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-ink">AI assistance</h3>
          <p className="text-xs text-muted">Generated copy can be edited in the draft field before saving.</p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => void generate()} disabled={loading || !prompt.trim()}>
          <Sparkles size={14} /> {loading ? "Generating..." : actionLabel}
        </Button>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      {message && <p role="status" className="text-xs text-emerald-700">{message}</p>}
      {results.map((result, index) => (
        <article key={`${index}-${result.slice(0, 16)}`} className="rounded-xl border border-line bg-white p-3">
          <p className="whitespace-pre-wrap text-xs leading-5 text-ink">{result}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => onUse(result)}>Use this variation</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => void copy(result)}>
              <Copy size={13} /> Copy
            </Button>
          </div>
        </article>
      ))}
    </section>
  );
}
