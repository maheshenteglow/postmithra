"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { ReelDraftForm } from "./reel-draft-form";
import { PostDraftForm } from "./post-draft-form";
import { PosterDraftForm } from "./poster-draft-form";

type Creation = {
  id: string;
  type: "reel" | "post" | "poster";
  title: string;
  payload: Record<string, unknown>;
};

export function EditCreation({ id }: { id: string }) {
  const [creation, setCreation] = useState<Creation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/content/${id}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) {
          setError(data.error || "Unable to load this draft.");
          return;
        }
        setCreation(data.creation);
      } catch {
        setError("Unable to reach the server. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  return (
    <Card className="p-5 sm:p-7">
      {loading && <div role="status" className="py-12 text-center text-sm text-muted">Loading draft...</div>}
      {!loading && error && <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {!loading && creation?.type === "reel" && <ReelDraftForm creationId={creation.id} initialPayload={creation.payload} />}
      {!loading && creation?.type === "post" && <PostDraftForm creationId={creation.id} initialPayload={creation.payload} />}
      {!loading && creation?.type === "poster" && <PosterDraftForm creationId={creation.id} initialPayload={creation.payload} />}
    </Card>
  );
}
