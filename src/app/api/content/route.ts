import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createCreation, listCreations, type CreationInput } from "@/lib/creations";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const url = new URL(request.url);
    const fromText = url.searchParams.get("from");
    const toText = url.searchParams.get("to");
    const from = fromText ? Date.parse(fromText) : undefined;
    const to = toText ? Date.parse(`${toText}T23:59:59.999Z`) : undefined;
    const sortParam = url.searchParams.get("sort");
    const sort = sortParam === "created" || sortParam === "scheduled" ? sortParam : "updated";
    const page = Math.min(Math.max(Number(url.searchParams.get("page") || 1), 1), 1000);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 100), 1), 200);
    const result = listCreations(user.id, {
      type: url.searchParams.get("type") || undefined,
      status: url.searchParams.get("status") || undefined,
      search: url.searchParams.get("search") || undefined,
      from: Number.isFinite(from) ? from : undefined,
      to: Number.isFinite(to) ? to : undefined,
      sort,
      page,
      limit,
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Unable to load creations." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: CreationInput;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (
    !body ||
    typeof body.type !== "string" ||
    typeof body.title !== "string" ||
    typeof body.payload !== "object" ||
    body.payload === null ||
    Array.isArray(body.payload)
  ) {
    return NextResponse.json({ error: "A valid type, title, and details are required." }, { status: 400 });
  }

  const result = createCreation(user.id, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ creation: result.creation }, { status: 201 });
}
