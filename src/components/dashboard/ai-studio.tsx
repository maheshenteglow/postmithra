"use client";

import { useEffect, useState } from "react";
import { Copy, RotateCcw, Save, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { MediaBrowser } from "@/components/dashboard/media-browser";

type Usage = {
  total: number;
  successful: number;
  failed: number;
};

export function AIStudio() {
  const [prompt, setPrompt] = useState("");
  const [platform, setPlatform] = useState("General");
  const [tone, setTone] = useState("Friendly");
  const [length, setLength] = useState("Medium");
  const [variations, setVariations] = useState("3");
  const [providerConfigured, setProviderConfigured] = useState<boolean | null>(null);
  const [providerName, setProviderName] = useState("");
  const [results, setResults] = useState<string[]>([]);
  const [mediaIds, setMediaIds] = useState<string[]>([]);
  const [usage, setUsage] = useState<Usage>({ total: 0, successful: 0, failed: 0 });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [edited, setEdited] = useState<Record<number, string>>({});

  async function loadStatus() {
    try {
      const [configResponse, usageResponse] = await Promise.all([
        fetch("/api/ai/config", { cache: "no-store" }),
        fetch("/api/ai/usage", { cache: "no-store" }),
      ]);
      if (configResponse.ok) {
        const config = await configResponse.json();
        setProviderConfigured(config.configured);
        setProviderName(config.provider);
      }
      if (usageResponse.ok) setUsage(await usageResponse.json());
    } catch {
      setProviderConfigured(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function generate() {
    setLoading(true);
    setMessage("");
    setError("");
    setResults([]);
    setEdited({});
    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          platform,
          tone,
          length,
          variations: Number(variations),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "AI generation failed.");
        await loadStatus();
        return;
      }
      setResults(data.variations);
      setEdited({});
      setMessage(`${data.variations.length} variations generated.`);
      await loadStatus();
    } catch {
      setError("Unable to reach the AI service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function saveVariation(index: number) {
    const content = edited[index] ?? results[index];
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "post",
          title: content.slice(0, 160),
          payload: {
            format: platform === "General" ? "Instagram caption" : `${platform} post`,
            topic: content,
            language: "English",
            tone,
            aiGenerated: true,
          },
          mediaIds,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to save generated content.");
        return;
      }
      setMessage("Generated content saved to My Creations.");
    } catch {
      setError("Unable to save generated content.");
    }
  }

  async function copyVariation(index: number) {
    try {
      await navigator.clipboard.writeText(edited[index] ?? results[index]);
      setMessage("Variation copied.");
    } catch {
      setError("Unable to copy the variation.");
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
      <Card className="p-5 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <Sparkles size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display font-bold text-ink">Create content variations</h2>
              <p className="text-xs text-muted">Configure a brief and regenerate until it fits.</p>
            </div>
          </div>
          {providerConfigured !== null && (
            <Badge variant={providerConfigured ? "default" : "muted"}>
              {providerConfigured ? `${providerName} configured` : "Provider not configured"}
            </Badge>
          )}
        </div>

        <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); generate(); }}>
          <label className="block text-sm font-semibold text-ink">
            Describe the content
            <Textarea
              className="mt-2 min-h-32"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Example: A friendly launch post for a new linen clothing collection..."
              maxLength={4000}
              required
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-ink">
              Platform
              <Select className="mt-2" value={platform} onChange={(event) => setPlatform(event.target.value)}>
                <option>General</option><option>Instagram</option><option>Facebook</option><option>LinkedIn</option>
              </Select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              Tone
              <Select className="mt-2" value={tone} onChange={(event) => setTone(event.target.value)}>
                <option>Professional</option><option>Friendly</option><option>Promotional</option>
                <option>Informative</option><option>Engaging</option><option>Creative</option>
              </Select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              Length
              <Select className="mt-2" value={length} onChange={(event) => setLength(event.target.value)}>
                <option>Short</option><option>Medium</option><option>Long</option>
              </Select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              Variations
              <Select className="mt-2" value={variations} onChange={(event) => setVariations(event.target.value)}>
                <option value="1">1 variation</option><option value="3">3 variations</option><option value="5">5 variations</option>
              </Select>
            </label>
          </div>
          {message && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700">{message}</p>}
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading || !prompt.trim()}>
            {loading ? "Generating..." : "Generate content"}
          </Button>
        </form>

        <div className="mt-6 rounded-2xl border border-line p-4">
          <MediaBrowser compact selectedIds={mediaIds} onSelectionChange={setMediaIds} />
        </div>

        {results.length > 0 && (
          <div className="mt-7 space-y-4">
            <h3 className="font-display font-bold text-ink">Generated variations</h3>
            {results.map((result, index) => (
              <article key={index} className="rounded-2xl border border-line p-4">
                <Textarea
                  className="min-h-32"
                  value={edited[index] ?? result}
                  onChange={(event) => setEdited((current) => ({ ...current, [index]: event.target.value }))}
                  maxLength={8000}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => copyVariation(index)}>
                    <Copy size={14} /> Copy
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={() => setEdited((current) => ({ ...current, [index]: results[index] }))}>
                    <RotateCcw size={14} /> Reset
                  </Button>
                  <Button type="button" size="sm" onClick={() => saveVariation(index)}>
                    <Save size={14} /> Save to My Creations
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      <Card className="h-fit p-5">
        <h2 className="font-display font-bold text-ink">AI usage</h2>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-brand-50 p-3 text-center"><p className="text-lg font-extrabold text-brand-700">{usage.total}</p><p className="text-[10px] text-muted">Total</p></div>
          <div className="rounded-xl bg-emerald-50 p-3 text-center"><p className="text-lg font-extrabold text-emerald-700">{usage.successful}</p><p className="text-[10px] text-muted">Success</p></div>
          <div className="rounded-xl bg-red-50 p-3 text-center"><p className="text-lg font-extrabold text-red-700">{usage.failed}</p><p className="text-[10px] text-muted">Failed</p></div>
        </div>
      </Card>
    </div>
  );
}
