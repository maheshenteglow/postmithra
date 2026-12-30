import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getCreation, updateCreation } from "@/lib/creations";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { id } = await context.params;

  let body: {
    status?: "draft" | "scheduled" | "archived";
    scheduledAt?: number | null;
    timezone?: string | null;
    channel?: string | null;
    notes?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body.status || !["draft", "scheduled", "archived"].includes(body.status)) {
    return NextResponse.json({ error: "Choose a valid creation status." }, { status: 400 });
  }

  const existing = getCreation(user.id, id);
  if (!existing) return NextResponse.json({ error: "Creation not found." }, { status: 404 });
  const scheduledAt = body.status === "scheduled"
    ? body.scheduledAt ?? existing.scheduledAt
    : null;
  if (body.status === "scheduled" && (!scheduledAt || scheduledAt <= 0)) {
    return NextResponse.json({ error: "Choose a valid scheduled date and time." }, { status: 400 });
  }

  const result = updateCreation(user.id, id, {
    type: existing.type,
    title: existing.title,
    payload: existing.payload,
    status: body.status,
    scheduledAt,
    timezone: body.timezone ?? existing.timezone,
    channel: body.channel ?? existing.channel,
    notes: body.notes ?? existing.notes,
  });
  if (!result.ok) {
    const status = result.error === "Creation not found." ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({ creation: result.creation });
}
