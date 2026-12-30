import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listCalendarCreations } from "@/lib/creations";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const url = new URL(request.url);
  const fromText = url.searchParams.get("from");
  const toText = url.searchParams.get("to");
  const from = fromText ? Date.parse(fromText) : NaN;
  const to = toText ? Date.parse(toText) : NaN;
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) {
    return NextResponse.json({ error: "A valid calendar range is required." }, { status: 400 });
  }
  if (to - from > 366 * 24 * 60 * 60 * 1000) {
    return NextResponse.json({ error: "Calendar range is too large." }, { status: 400 });
  }

  try {
    const creations = listCalendarCreations(user.id, from, to);
    return NextResponse.json({ creations });
  } catch {
    return NextResponse.json({ error: "Unable to load the calendar." }, { status: 500 });
  }
}
