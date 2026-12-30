"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { ReelDraftForm } from "./reel-draft-form";
import { PostDraftForm } from "./post-draft-form";
import { PosterDraftForm } from "./poster-draft-form";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Creation = {
  id: string;
  type: "reel" | "post" | "poster";
  title: string;
  payload: Record<string, unknown>;
  status: "draft" | "scheduled" | "archived";
  scheduledAt: number | null;
  timezone: string | null;
  channel: string | null;
  notes: string | null;
  mediaIds: string[];
};

type HistoryEntry = {
  id: string;
  previous_status: string | null;
  new_status: string;
  note: string | null;
  created_at: number;
};

export function EditCreation({ id }: { id: string }) {
  const [creation, setCreation] = useState<Creation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"draft" | "scheduled" | "archived">("draft");
  const [scheduledAt, setScheduledAt] = useState("");
  const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const [channel, setChannel] = useState("");
  const [notes, setNotes] = useState("");
  const [planningSaving, setPlanningSaving] = useState(false);
  const [planningMessage, setPlanningMessage] = useState("");
  const [planningError, setPlanningError] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>([]);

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
        const historyResponse = await fetch(`/api/content/${id}/history`, { cache: "no-store" });
        if (historyResponse.ok) {
          const historyData = await historyResponse.json();
          setHistory(historyData.history || []);
        }
        setStatus(data.creation.status);
        setTimezone(data.creation.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
        setChannel(data.creation.channel || "");
        setNotes(data.creation.notes || "");
        if (data.creation.scheduledAt) {
          const date = new Date(data.creation.scheduledAt);
          const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
          setScheduledAt(local.toISOString().slice(0, 16));
        } else {
          setScheduledAt("");
        }
      } catch {
        setError("Unable to reach the server. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  async function savePlanning() {
    if (!creation) return;
    setPlanningSaving(true);
    setPlanningMessage("");
    setPlanningError("");
    try {
      const parsedSchedule = scheduledAt ? new Date(scheduledAt).getTime() : null;
      const response = await fetch(`/api/content/${creation.id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          scheduledAt: status === "scheduled" ? parsedSchedule : null,
          timezone: timezone.trim() || null,
          channel: channel.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setPlanningError(data.error || "Unable to save planning details.");
        return;
      }
      setCreation(data.creation);
      setPlanningMessage("Planning details saved successfully.");
      const historyResponse = await fetch(`/api/content/${creation.id}/history`, { cache: "no-store" });
      if (historyResponse.ok) {
        const historyData = await historyResponse.json();
        setHistory(historyData.history || []);
      }
    } catch {
      setPlanningError("Unable to reach the server. Please try again.");
    } finally {
      setPlanningSaving(false);
    }
  }

  return (
    <Card className="p-5 sm:p-7">
      {loading && <div role="status" className="py-12 text-center text-sm text-muted">Loading draft...</div>}
      {!loading && error && <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {!loading && creation && (
        <div className="mb-6 rounded-2xl border border-line bg-brand-50/40 p-4 sm:p-5">
          <h2 className="font-display font-bold text-ink">Planning</h2>
          <p className="mt-1 text-xs text-muted">Calendar planning does not publish or connect to social platforms.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-ink">
              Status
              <Select className="mt-2" value={status} onChange={(event) => setStatus(event.target.value as "draft" | "scheduled" | "archived")}>
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="archived">Archived</option>
              </Select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              Time zone
              <Input className="mt-2" value={timezone} onChange={(event) => setTimezone(event.target.value)} maxLength={100} />
            </label>
            {status === "scheduled" && (
              <label className="block text-sm font-semibold text-ink sm:col-span-2">
                Scheduled date and time
                <Input className="mt-2" type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} />
              </label>
            )}
            <label className="block text-sm font-semibold text-ink">
              Channel label
              <Input className="mt-2" value={channel} onChange={(event) => setChannel(event.target.value)} placeholder="Instagram, Facebook, or internal label" maxLength={80} />
            </label>
            <label className="block text-sm font-semibold text-ink">
              Planning notes
              <Textarea className="mt-2" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} />
            </label>
          </div>
          {planningMessage && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700">{planningMessage}</p>}
          {planningError && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">{planningError}</p>}
          <Button type="button" className="mt-4 w-full sm:w-auto" onClick={savePlanning} disabled={planningSaving}>
            {planningSaving ? "Saving planning..." : "Save planning"}
          </Button>
        </div>
      )}
      {!loading && creation && history.length > 0 && (
        <div className="mb-6 rounded-2xl border border-line p-4 sm:p-5">
          <h2 className="font-display font-bold text-ink">Status history</h2>
          <div className="mt-3 divide-y divide-line">
            {history.map((entry) => (
              <div key={entry.id} className="py-2 text-xs text-muted">
                {entry.previous_status ? `${entry.previous_status} -> ` : ""}{entry.new_status}
                <span className="ml-2">{new Date(entry.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {!loading && creation?.type === "reel" && <ReelDraftForm creationId={creation.id} initialPayload={creation.payload} initialMediaIds={creation.mediaIds} />}
      {!loading && creation?.type === "post" && <PostDraftForm creationId={creation.id} initialPayload={creation.payload} initialMediaIds={creation.mediaIds} />}
      {!loading && creation?.type === "poster" && <PosterDraftForm creationId={creation.id} initialPayload={creation.payload} initialMediaIds={creation.mediaIds} />}
    </Card>
  );
}
