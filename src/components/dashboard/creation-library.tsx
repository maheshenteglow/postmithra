"use client";

import { useEffect, useState } from "react";
import { Clapperboard, FileText, ImagePlus, Library, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import Link from "next/link";

type Creation = {
  id: string;
  type: "reel" | "post" | "poster";
  title: string;
  status: "draft";
  updatedAt: number;
};

const labels = { reel: "Reel idea", post: "Post content", poster: "AI poster" };
const icons = { reel: Clapperboard, post: FileText, poster: ImagePlus };

export function CreationLibrary() {
  const [creations, setCreations] = useState<Creation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/content", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to load creations.");
        return;
      }
      setCreations(data.creations);
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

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
      {loading && <div role="status" className="py-12 text-center text-sm text-muted">Loading your creations...</div>}
      {!loading && error && <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {!loading && !error && creations.length === 0 && (
        <div className="py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Library size={21} aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display font-bold text-ink">No drafts yet</h2>
          <p className="mt-2 text-sm text-muted">Save a reel, post, or poster brief to find it here.</p>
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
                    <Badge variant="muted">Draft</Badge>
                  </div>
                  <Link
                    href={`/dashboard/creations/${creation.id}/edit`}
                    className="flex h-10 shrink-0 items-center justify-center rounded-xl px-3 text-xs font-bold text-brand-700 hover:bg-brand-50"
                  >
                    Edit
                  </Link>
                  <p className="mt-1 text-xs text-muted">Updated {new Date(creation.updatedAt).toLocaleString()}</p>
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
