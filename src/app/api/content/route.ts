import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createCreation, listCreations, type CreationInput } from "@/lib/creations";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    return NextResponse.json({ creations: listCreations(user.id) });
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
