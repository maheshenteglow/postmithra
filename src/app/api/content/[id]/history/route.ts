import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listCreationHistory } from "@/lib/creations";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  try {
    const history = listCreationHistory(user.id, id);
    if (history === null) return NextResponse.json({ error: "Creation not found." }, { status: 404 });
    return NextResponse.json({ history });
  } catch {
    return NextResponse.json({ error: "Unable to load status history." }, { status: 500 });
  }
}
