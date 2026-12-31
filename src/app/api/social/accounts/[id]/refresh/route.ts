import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isSafeSameOriginRequest } from "@/lib/request-security";
import { SocialOAuthError } from "@/lib/social-oauth";
import { refreshSocialAccount } from "@/lib/social-providers";

export async function POST(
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
    await refreshSocialAccount(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof SocialOAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unable to refresh the social account." }, { status: 500 });
  }
}
