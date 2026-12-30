"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Creation = {
  id: string;
  type: "reel" | "post" | "poster";
  title: string;
  status: "draft" | "scheduled" | "archived";
  scheduledAt: number | null;
};

export function ContentCalendar() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [creations, setCreations] = useState<Creation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const range = useMemo(() => {
    const from = new Date(month.getFullYear(), month.getMonth(), 1);
    const to = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59, 999);
    return { from, to };
  }, [month]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          from: range.from.toISOString(),
          to: range.to.toISOString(),
        });
        const response = await fetch(`/api/calendar?${params.toString()}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) {
          setError(data.error || "Unable to load scheduled content.");
          return;
        }
        setCreations(data.creations);
      } catch {
        setError("Unable to reach the server. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [range]);

  const days = useMemo(() => {
    const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells: Array<{ date: Date | null; key: string }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ date: null, key: `blank-${i}` });
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(month.getFullYear(), month.getMonth(), day);
      cells.push({ date, key: date.toISOString() });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ date: null, key: `blank-end-${cells.length}` });
    }
    return cells;
  }, [month]);

  function itemsForDate(date: Date) {
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const dayEnd = dayStart + 24 * 60 * 60 * 1000;
    return creations.filter((creation) =>
      creation.scheduledAt !== null &&
      creation.scheduledAt >= dayStart &&
      creation.scheduledAt < dayEnd
    );
  }

  function moveMonth(delta: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  }

  function goToday() {
    const now = new Date();
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold text-ink">
          {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </h2>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => moveMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={16} />
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={goToday}>Today</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => moveMonth(1)} aria-label="Next month">
            <ChevronRight size={16} />
          </Button>
        </div>
      </div>
      {loading && <div role="status" className="py-10 text-center text-sm text-muted">Loading scheduled content...</div>}
      {!loading && error && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {!loading && !error && (
        <>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line text-center">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="bg-brand-50/60 py-2 text-[10px] font-bold uppercase text-muted">{day}</div>
            ))}
            {days.map((cell) => {
              const items = cell.date ? itemsForDate(cell.date) : [];
              return (
                <div key={cell.key} className="min-h-20 bg-white p-1.5 sm:min-h-28 sm:p-2">
                  {cell.date && (
                    <>
                      <p className="text-left text-[11px] font-bold text-ink">{cell.date.getDate()}</p>
                      <div className="mt-1 space-y-1">
                        {items.slice(0, 3).map((item) => (
                          <Link
                            key={item.id}
                            href={`/dashboard/creations/${item.id}/edit`}
                            className="block truncate rounded-md bg-brand-50 px-1 py-1 text-left text-[9px] font-bold text-brand-700 sm:text-[10px]"
                          >
                            {item.title}
                          </Link>
                        ))}
                        {items.length > 3 && <p className="text-[9px] text-muted">+{items.length - 3} more</p>}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          {creations.length === 0 && (
            <div className="py-6 text-center">
              <Badge variant="muted">No scheduled content this month</Badge>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
