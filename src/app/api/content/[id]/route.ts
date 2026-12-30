import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { deleteCreation, getCreation, updateCreation, type CreationInput } from "@/lib/creations";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  try {
    const creation = getCreation(user.id, id);
    if (!creation) return NextResponse.json({ error: "Creation not found." }, { status: 404 });
    return NextResponse.json({ creation });
  } catch {
    return NextResponse.json({ error: "Unable to load the creation." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  try {
    if (!deleteCreation(user.id, id)) {
      return NextResponse.json({ error: "Creation not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to delete the creation." }, { status: 500 });
  }
}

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

  const result = updateCreation(user.id, id, body);
  if (!result.ok) {
    const status = result.error === "Creation not found." ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({ creation: result.creation });
}
