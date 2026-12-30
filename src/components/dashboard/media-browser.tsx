"use client";

import { useEffect, useState, type DragEvent } from "react";
import { ImagePlus, Search, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

export type MediaAsset = {
  id: string;
  originalName: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
  createdAt: number;
  url: string;
};

type Props = {
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  showDelete?: boolean;
  compact?: boolean;
  maxSelection?: number;
};

export function MediaBrowser({
  selectedIds,
  onSelectionChange,
  showDelete = false,
  compact = false,
  maxSelection = 10,
}: Props) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<MediaAsset | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (search) params.set("search", search);
        if (filter) params.set("type", filter);
        const response = await fetch(`/api/media${params.size ? `?${params}` : ""}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load images.");
        if (!Array.isArray(data.assets) || !data.assets.every(isMediaAsset)) {
          throw new Error("The media response was invalid.");
        }
        if (active) setAssets(data.assets);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load images.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [search, filter, refreshKey]);

  function selectAsset(id: string) {
    if (!selectedIds || !onSelectionChange) return;
    const next = selectedIds.includes(id)
      ? selectedIds.filter((selectedId) => selectedId !== id)
      : selectedIds.length >= maxSelection ? selectedIds : [...selectedIds, id];
    if (next.length === selectedIds.length && !selectedIds.includes(id)) {
      setError(`Select up to ${maxSelection} image${maxSelection === 1 ? "" : "s"}.`);
      return;
    }
    setError("");
    onSelectionChange(next);
  }

  async function uploadFiles(files: FileList | File[]) {
    const selectedFiles = Array.from(files);
    if (!selectedFiles.length) return;
    setUploading(true);
    setError("");
    setMessage("");
    const uploaded: MediaAsset[] = [];
    let uploadError = "";
    try {
      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append("file", file);
        try {
          const response = await fetch("/api/media", { method: "POST", body: formData });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || `Unable to upload ${file.name}.`);
          if (!isMediaAsset(data.asset)) throw new Error("The uploaded image response was invalid.");
          uploaded.push(data.asset);
        } catch (fileError) {
          uploadError = fileError instanceof Error ? fileError.message : `Unable to upload ${file.name}.`;
          break;
        }
      }
      if (uploaded.length) {
        setMessage(`${uploaded.length} image${uploaded.length === 1 ? "" : "s"} uploaded.`);
        setRefreshKey((current) => current + 1);
      }
      if (selectedIds && onSelectionChange) {
        onSelectionChange([...new Set([...selectedIds, ...uploaded.map((asset) => asset.id)])].slice(0, maxSelection));
      }
      setSearch("");
      setSearchText("");
      if (uploadError) setError(uploadError);
    } catch {
      setError("Unable to upload images.");
    } finally {
      setUploading(false);
    }
  }

  async function removeAsset(asset: MediaAsset) {
    if (!window.confirm(`Delete "${asset.originalName}"? This also detaches it from saved drafts.`)) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/media/${asset.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to delete image.");
      setAssets((current) => current.filter((entry) => entry.id !== asset.id));
      if (selectedIds && onSelectionChange) {
        onSelectionChange(selectedIds.filter((id) => id !== asset.id));
      }
      if (preview?.id === asset.id) setPreview(null);
      setMessage("Image deleted.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete image.");
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    void uploadFiles(event.dataTransfer.files);
  }

  const selectable = Boolean(selectedIds && onSelectionChange);
  return (
    <section className={compact ? "space-y-3" : "space-y-5"}>
      {!compact && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-ink">Your images</h2>
            <p className="mt-1 text-xs text-muted">JPG, PNG, or WebP up to 10 MB per image.</p>
          </div>
          {selectable && <p className="text-xs text-muted">{selectedIds?.length ?? 0}/{maxSelection} selected</p>}
        </div>
      )}

      <label
        htmlFor="media-upload"
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-brand-200 bg-brand-50/50 px-4 py-5 text-center transition hover:bg-brand-50 focus-within:ring-2 focus-within:ring-brand-500"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
          <Upload size={18} aria-hidden="true" />
        </span>
        <span className="mt-2 text-sm font-bold text-ink">{uploading ? "Uploading..." : "Choose images or drag them here"}</span>
        <span className="mt-1 text-xs text-muted">Files are validated and stored privately on this server.</span>
        <input
          id="media-upload"
          className="sr-only"
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          multiple
          disabled={uploading}
          onChange={(event) => {
            if (event.currentTarget.files) void uploadFiles(event.currentTarget.files);
            event.currentTarget.value = "";
          }}
        />
      </label>

      <div
        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px_auto]"
      >
        <label className="relative">
          <span className="sr-only">Search uploaded images</span>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} aria-hidden="true" />
          <Input className="pl-9" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search file names" />
        </label>
        <Select aria-label="Filter images by format" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="">All formats</option>
          <option value="image/jpeg">JPG / JPEG</option>
          <option value="image/png">PNG</option>
          <option value="image/webp">WebP</option>
        </Select>
        <Button type="button" variant="outline" onClick={() => setSearch(searchText.trim())}>Search</Button>
      </div>

      {message && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
      {loading && <div role="status" className="py-8 text-center text-sm text-muted">Loading your images...</div>}
      {!loading && !error && assets.length === 0 && (
        <div className="rounded-2xl border border-line py-9 text-center">
          <ImagePlus className="mx-auto text-brand-600" size={24} aria-hidden="true" />
          <h3 className="mt-3 font-display font-bold text-ink">{search || filter ? "No matching images" : "No images uploaded yet"}</h3>
          <p className="mt-1 text-xs text-muted">Upload a JPG, PNG, or WebP to start attaching media to drafts.</p>
        </div>
      )}
      {!loading && assets.length > 0 && (
        <div className={`grid gap-3 ${compact ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"}`}>
          {assets.map((asset) => {
            const selected = selectedIds?.includes(asset.id) ?? false;
            return (
              <article
                key={asset.id}
                className={`overflow-hidden rounded-2xl border bg-white ${selected ? "border-brand-500 ring-2 ring-brand-100" : "border-line"}`}
              >
                {selectable && (
                  <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs font-semibold text-ink">
                    <input type="checkbox" checked={selected} onChange={() => selectAsset(asset.id)} />
                    Attach image
                  </label>
                )}
                <button
                  type="button"
                  className="block aspect-square w-full overflow-hidden bg-slate-50"
                  onClick={() => setPreview(asset)}
                  aria-label={`Preview ${asset.originalName}`}
                >
                  <img className="h-full w-full object-cover" src={asset.url} alt={asset.originalName} loading="lazy" />
                </button>
                <div className="p-3">
                  <p className="truncate text-xs font-bold text-ink" title={asset.originalName}>{asset.originalName}</p>
                  <p className="mt-1 text-[10px] text-muted">{formatBytes(asset.sizeBytes)} · {new Date(asset.createdAt).toLocaleDateString()}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase text-muted">{asset.mimeType.replace("image/", "")}</span>
                    {showDelete && (
                      <button
                        type="button"
                        onClick={() => void removeAsset(asset)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-red-700"
                        aria-label={`Delete ${asset.originalName}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${preview.originalName}`}
          onClick={() => setPreview(null)}
        >
          <div className="relative max-h-full max-w-5xl rounded-2xl bg-white p-3" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="absolute right-4 top-4 z-10 rounded-full bg-white p-2 text-ink shadow" onClick={() => setPreview(null)} aria-label="Close preview">
              <X size={18} aria-hidden="true" />
            </button>
            <img className="max-h-[80vh] max-w-full rounded-xl object-contain" src={preview.url} alt={preview.originalName} />
            <p className="px-1 pt-2 text-xs text-muted">{preview.originalName} · {formatBytes(preview.sizeBytes)}</p>
          </div>
        </div>
      )}
    </section>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isMediaAsset(value: unknown): value is MediaAsset {
  if (!value || typeof value !== "object") return false;
  const asset = value as Record<string, unknown>;
  return typeof asset.id === "string" &&
    typeof asset.originalName === "string" &&
    (asset.mimeType === "image/jpeg" || asset.mimeType === "image/png" || asset.mimeType === "image/webp") &&
    typeof asset.sizeBytes === "number" &&
    typeof asset.createdAt === "number" &&
    typeof asset.url === "string";
}
