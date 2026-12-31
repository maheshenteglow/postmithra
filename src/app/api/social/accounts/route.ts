import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  listSocialAccounts,
  markExpiredAccounts,
  SocialOAuthError,
} from "@/lib/social-oauth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    markExpiredAccounts(user.id);
    return NextResponse.json(
      { accounts: listSocialAccounts(user.id) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof SocialOAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unable to load social accounts." }, { status: 500 });
  }
}
