"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type SaveDraftButtonProps = {
  type: "reel" | "post" | "poster";
  title: string;
  payload: Record<string, unknown>;
  children: ReactNode;
  creationId?: string;
  mediaIds?: string[];
};

export function SaveDraftButton({ type, title, payload, children, creationId, mediaIds }: SaveDraftButtonProps) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function saveDraft() {
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(creationId ? `/api/content/${creationId}` : "/api/content", {
        method: creationId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, title, payload, mediaIds }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to save the draft.");
        return;
      }
      setMessage(creationId ? "Draft updated successfully." : "Draft saved successfully.");
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <Button type="button" className="w-full" onClick={saveDraft} disabled={loading}>
        {loading ? "Saving draft..." : children}
      </Button>
      {message && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-emerald-700">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700">{error}</p>}
    </div>
  );
}
