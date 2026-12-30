"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Save } from "lucide-react";
import { MediaBrowser } from "@/components/dashboard/media-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/input";

type Template = "square" | "portrait" | "story";
type Alignment = "left" | "center" | "right";
type VerticalPosition = "top" | "center" | "bottom";

const dimensions: Record<Template, { width: number; height: number; label: string }> = {
  square: { width: 1080, height: 1080, label: "Square · 1:1" },
  portrait: { width: 1080, height: 1350, label: "Portrait · 4:5" },
  story: { width: 1080, height: 1920, label: "Story · 9:16" },
};

type Props = { initialCreationId?: string };

export function PosterDesigner({ initialCreationId }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [creationId, setCreationId] = useState(initialCreationId || "");
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<Template>("square");
  const [heading, setHeading] = useState("");
  const [description, setDescription] = useState("");
  const [callToAction, setCallToAction] = useState("");
  const [alignment, setAlignment] = useState<Alignment>("center");
  const [verticalPosition, setVerticalPosition] = useState<VerticalPosition>("center");
  const [fontSize, setFontSize] = useState(88);
  const [textColor, setTextColor] = useState("#ffffff");
  const [backgroundColor, setBackgroundColor] = useState("#5b36c8");
  const [sourceMediaId, setSourceMediaId] = useState<string | null>(null);
  const [loadingDraft, setLoadingDraft] = useState(Boolean(initialCreationId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!initialCreationId) return;
    let active = true;
    async function loadDraft() {
      try {
        const response = await fetch(`/api/content/${initialCreationId}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load this poster draft.");
        const payload = data.creation.payload as Record<string, unknown>;
        if (!active) return;
        setCreationId(data.creation.id);
        setTitle(data.creation.title || "");
        setTemplate(isTemplate(payload.template) ? payload.template : "square");
        setHeading(stringValue(payload.heading));
        setDescription(stringValue(payload.supportingText));
        setCallToAction(stringValue(payload.callToAction));
        setAlignment(isAlignment(payload.alignment) ? payload.alignment : "center");
        setVerticalPosition(isVerticalPosition(payload.verticalPosition) ? payload.verticalPosition : "center");
        setFontSize(typeof payload.fontSize === "number" ? payload.fontSize : 88);
        setTextColor(isColor(payload.textColor) ? payload.textColor : "#ffffff");
        setBackgroundColor(isColor(payload.backgroundColor) ? payload.backgroundColor : "#5b36c8");
        setSourceMediaId(typeof payload.sourceMediaId === "string" ? payload.sourceMediaId : null);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load this poster draft.");
      } finally {
        if (active) setLoadingDraft(false);
      }
    }
    void loadDraft();
    return () => { active = false; };
  }, [initialCreationId]);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    const canvasSize = dimensions[template];
    if (!canvas) return;
    canvas.width = canvasSize.width;
    canvas.height = canvasSize.height;
    const context = canvas.getContext("2d");
    if (!context) {
      setError("Poster preview is unavailable in this browser.");
      return;
    }

    const draw = (image?: HTMLImageElement) => {
      if (!active) return;
      context.clearRect(0, 0, canvasSize.width, canvasSize.height);
      context.fillStyle = backgroundColor;
      context.fillRect(0, 0, canvasSize.width, canvasSize.height);
      if (image) {
        const scale = Math.max(canvasSize.width / image.width, canvasSize.height / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        context.drawImage(image, (canvasSize.width - width) / 2, (canvasSize.height - height) / 2, width, height);
        context.globalAlpha = 0.38;
        context.fillStyle = backgroundColor;
        context.fillRect(0, 0, canvasSize.width, canvasSize.height);
        context.globalAlpha = 1;
      }

      const margin = canvasSize.width * 0.1;
      const maxTextWidth = canvasSize.width - margin * 2;
      const textX = alignment === "left" ? margin
        : alignment === "right" ? canvasSize.width - margin
          : canvasSize.width / 2;
      context.textAlign = alignment;
      context.textBaseline = "top";
      context.fillStyle = textColor;
      context.shadowColor = "rgba(0,0,0,.16)";
      context.shadowBlur = 12;

      context.font = `800 ${fontSize}px "DM Sans", sans-serif`;
      const headingLines = wrapText(context, heading || "Your headline", maxTextWidth);
      context.font = `500 ${Math.max(28, Math.round(fontSize * 0.38))}px "DM Sans", sans-serif`;
      const descriptionLines = wrapText(context, description, maxTextWidth);
      const headingLineHeight = Math.round(fontSize * 1.16);
      const descriptionLineHeight = Math.round(fontSize * 0.56);
      const ctaHeight = callToAction ? Math.round(fontSize * 0.9) : 0;
      const contentHeight =
        headingLines.length * headingLineHeight +
        descriptionLines.length * descriptionLineHeight +
        (descriptionLines.length && callToAction ? fontSize * 0.38 : 0) +
        ctaHeight;
      let y = verticalPosition === "top" ? canvasSize.height * 0.16
        : verticalPosition === "bottom" ? canvasSize.height * 0.84 - contentHeight
          : (canvasSize.height - contentHeight) / 2;

      for (const line of headingLines) {
        context.fillText(line, textX, y, maxTextWidth);
        y += headingLineHeight;
      }
      if (descriptionLines.length) y += Math.round(fontSize * 0.25);
      for (const line of descriptionLines) {
        context.fillText(line, textX, y, maxTextWidth);
        y += descriptionLineHeight;
      }
      if (callToAction) {
        y += Math.round(fontSize * 0.35);
        context.font = `700 ${Math.max(24, Math.round(fontSize * 0.34))}px "DM Sans", sans-serif`;
        context.fillText(callToAction, textX, y, maxTextWidth);
      }
      context.shadowBlur = 0;
    };

    if (!sourceMediaId) {
      draw();
      return () => { active = false; };
    }
    const image = new Image();
    image.onload = () => draw(image);
    image.onerror = () => {
      if (active) setError("The selected source image could not be loaded.");
      draw();
    };
    image.src = `/api/media/${sourceMediaId}/file`;
    return () => { active = false; };
  }, [alignment, backgroundColor, callToAction, description, fontSize, heading, sourceMediaId, template, textColor, verticalPosition]);

  async function exportBlob(type: "image/png" | "image/jpeg") {
    const canvas = canvasRef.current;
    if (!canvas) throw new Error("Poster preview is unavailable.");
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Unable to export the poster.")), type, 0.92);
    });
  }

  async function download(type: "image/png" | "image/jpeg") {
    setError("");
    try {
      const blob = await exportBlob(type);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeDownloadName(title || heading || "postmitra-poster")}.${type === "image/png" ? "png" : "jpg"}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(`Poster exported as ${type === "image/png" ? "PNG" : "JPG"}.`);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Unable to export the poster.");
    }
  }

  async function savePoster() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const blob = await exportBlob("image/jpeg");
      const formData = new FormData();
      formData.append("file", new File([blob], `${safeDownloadName(title || heading || "poster")}.jpg`, { type: "image/jpeg" }));
      const uploadResponse = await fetch("/api/media", { method: "POST", body: formData });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok) throw new Error(uploadData.error || "Unable to save the exported image.");

      const designResponse = await fetch("/api/poster-designs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creationId: creationId || undefined,
          title: title.trim() || heading.trim() || "Untitled poster",
          template,
          heading,
          description,
          callToAction,
          alignment,
          verticalPosition,
          fontSize,
          textColor,
          backgroundColor,
          sourceMediaId,
          exportMediaId: uploadData.asset.id,
        }),
      });
      const designData = await designResponse.json();
      if (!designResponse.ok) {
        throw new Error(`${designData.error || "Unable to save poster details."} The exported image is available in Media Library.`);
      }
      setCreationId(designData.creation.id);
      setMessage("Poster design and draft saved to My Creations.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save the poster draft.");
    } finally {
      setSaving(false);
    }
  }

  function chooseSource(ids: string[]) {
    setSourceMediaId(ids[0] || null);
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)]">
      <section className="space-y-5 rounded-2xl border border-line bg-white p-4 sm:p-6">
        <div>
          <h2 className="font-display font-bold text-ink">Poster content</h2>
          <p className="mt-1 text-xs text-muted">Edits update the live canvas preview.</p>
        </div>
        <label className="block text-sm font-semibold text-ink">Draft title
          <Input className="mt-2" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} placeholder="Summer collection launch" />
        </label>
        <MediaBrowser
          compact
          selectedIds={sourceMediaId ? [sourceMediaId] : []}
          onSelectionChange={chooseSource}
          maxSelection={1}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-ink">Template
            <Select className="mt-2" value={template} onChange={(event) => setTemplate(event.target.value as Template)}>
              {Object.entries(dimensions).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
            </Select>
          </label>
          <label className="block text-sm font-semibold text-ink">Text size: {fontSize}px
            <Input className="mt-2" type="range" min={28} max={144} value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} />
          </label>
        </div>
        <label className="block text-sm font-semibold text-ink">Heading
          <Input className="mt-2" value={heading} onChange={(event) => setHeading(event.target.value)} maxLength={160} placeholder="A headline worth sharing" />
        </label>
        <label className="block text-sm font-semibold text-ink">Description
          <Textarea className="mt-2 min-h-24" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} placeholder="Add a short supporting message or offer." />
        </label>
        <label className="block text-sm font-semibold text-ink">Call to action
          <Input className="mt-2" value={callToAction} onChange={(event) => setCallToAction(event.target.value)} maxLength={100} placeholder="Shop the collection" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-ink">Horizontal alignment
            <Select className="mt-2" value={alignment} onChange={(event) => setAlignment(event.target.value as Alignment)}>
              <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
            </Select>
          </label>
          <label className="block text-sm font-semibold text-ink">Vertical position
            <Select className="mt-2" value={verticalPosition} onChange={(event) => setVerticalPosition(event.target.value as VerticalPosition)}>
              <option value="top">Top</option><option value="center">Center</option><option value="bottom">Bottom</option>
            </Select>
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm font-semibold text-ink">
            Text color <Input className="h-10 w-14 p-1" type="color" value={textColor} onChange={(event) => setTextColor(event.target.value)} />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm font-semibold text-ink">
            Background color <Input className="h-10 w-14 p-1" type="color" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} />
          </label>
        </div>
      </section>

      <section className="h-fit space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-6">
        <div>
          <h2 className="font-display font-bold text-ink">Live preview</h2>
          <p className="mt-1 text-xs text-muted">{dimensions[template].width} × {dimensions[template].height}px</p>
        </div>
        <div className="overflow-hidden rounded-xl border border-line bg-slate-50 p-2">
          <canvas ref={canvasRef} className="mx-auto block max-h-[65vh] w-full object-contain" aria-label="Poster canvas preview" />
        </div>
        {message && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">{message}</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
        {loadingDraft && <p role="status" className="text-xs text-muted">Loading saved poster...</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button type="button" variant="outline" onClick={() => void download("image/png")} disabled={loadingDraft || saving}>
            <Download size={15} /> Export PNG
          </Button>
          <Button type="button" variant="outline" onClick={() => void download("image/jpeg")} disabled={loadingDraft || saving}>
            <Download size={15} /> Export JPG
          </Button>
        </div>
        <Button type="button" className="w-full" onClick={() => void savePoster()} disabled={loadingDraft || saving}>
          <Save size={15} /> {saving ? "Saving poster..." : creationId ? "Update poster draft" : "Save poster to My Creations"}
        </Button>
      </section>
    </div>
  );
}

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (!text.trim()) return [];
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function safeDownloadName(value: string) {
  return value.trim().replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "postmitra-poster";
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function isTemplate(value: unknown): value is Template {
  return value === "square" || value === "portrait" || value === "story";
}

function isAlignment(value: unknown): value is Alignment {
  return value === "left" || value === "center" || value === "right";
}

function isVerticalPosition(value: unknown): value is VerticalPosition {
  return value === "top" || value === "center" || value === "bottom";
}

function isColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}
