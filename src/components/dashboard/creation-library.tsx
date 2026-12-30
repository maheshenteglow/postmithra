"use client";

import { useCallback, useEffect, useState } from "react";
import { Clapperboard, FileText, ImagePlus, Library, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

type Creation = {
  id: string;
  type: "reel" | "post" | "poster";
  title: string;
  status: "draft" | "scheduled" | "archived";
  updatedAt: number;
  scheduledAt: number | null;
};

const labels = { reel: "Reel idea", post: "Post content", poster: "AI poster" };
const icons = { reel: Clapperboard, post: FileText, poster: ImagePlus };

export function CreationLibrary() {
  const [creations, setCreations] = useState<Creation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [total, setTotal] = useState(0);

  const load = useCallback(async (nextSearch = search, nextType = type, nextStatus = status) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      if (nextType) params.set("type", nextType);
      if (nextStatus) params.set("status", nextStatus);
      const response = await fetch(`/api/content${params.size ? `?${params.toString()}` : ""}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to load creations.");
        return;
      }
      setCreations(data.creations);
      setTotal(data.total);
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [search, type, status]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(id: string) {
    setError("");
    try {
      const response = await fetch(`/api/content/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Unable to delete the creation.");
        return;
      }
      setCreations((current) => current.filter((creation) => creation.id !== id));
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  return (
    <Card className="p-5 sm:p-7">
      <form className="mb-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px_auto_auto]" onSubmit={(event) => { event.preventDefault(); load(search, type, status); }}>
        <label className="sr-only" htmlFor="creation-search">Search creations</label>
        <Input id="creation-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search creation titles" />
        <Select aria-label="Filter by content type" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">All types</option>
          <option value="reel">Reel</option>
          <option value="post">Post</option>
          <option value="poster">Poster</option>
        </Select>
        <Select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
          <option value="archived">Archived</option>
        </Select>
        <Button type="submit" className="w-full">Apply</Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => {
            setSearch("");
            setType("");
            setStatus("");
            load("", "", "");
          }}
        >
          Clear
        </Button>
      </form>
      {!loading && <p className="mb-3 text-xs text-muted">{total} {total === 1 ? "creation" : "creations"}</p>}
      {loading && <div role="status" className="py-12 text-center text-sm text-muted">Loading your creations...</div>}
      {!loading && error && <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {!loading && !error && creations.length === 0 && (
        <div className="py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Library size={21} aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display font-bold text-ink">{search || type || status ? "No matching creations" : "No creations yet"}</h2>
          <p className="mt-2 text-sm text-muted">{search || type || status ? "Try clearing or changing your filters." : "Save a reel, post, or poster brief to find it here."}</p>
        </div>
      )}
      {!loading && creations.length > 0 && (
        <div className="divide-y divide-line">
          {creations.map((creation) => {
            const Icon = icons[creation.type];
            return (
              <article key={creation.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-sm font-bold text-ink">{creation.title}</h2>
                    <Badge variant="muted">{labels[creation.type]}</Badge>
                    <Badge variant="muted">{creation.status === "scheduled" ? "Scheduled" : creation.status === "archived" ? "Archived" : "Draft"}</Badge>
                  </div>
                  <Link
                    href={`/dashboard/creations/${creation.id}/edit`}
                    className="flex h-10 shrink-0 items-center justify-center rounded-xl px-3 text-xs font-bold text-brand-700 hover:bg-brand-50"
                  >
                    Edit
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {creation.status === "scheduled" && creation.scheduledAt
                      ? `Scheduled ${new Date(creation.scheduledAt).toLocaleString()}`
                      : `Updated ${new Date(creation.updatedAt).toLocaleString()}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(creation.id)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-red-50 hover:text-red-700"
                  aria-label={`Delete ${creation.title}`}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </article>
            );
          })}
        </div>
      )}
    </Card>
  );
}
