import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listSocialAccounts, markExpiredAccounts } from "@/lib/social-oauth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  markExpiredAccounts(user.id);
  const account = listSocialAccounts(user.id).find((item) => item.id === id);
  if (!account) return NextResponse.json({ error: "Social account not found." }, { status: 404 });
  return NextResponse.json({ account }, { headers: { "Cache-Control": "private, no-store" } });
}
