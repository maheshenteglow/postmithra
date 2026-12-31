import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isSafeSameOriginRequest } from "@/lib/request-security";
import {
  providerAuthorizationUrl,
  SocialOAuthError,
  type SocialProvider,
} from "@/lib/social-oauth";

export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { provider: rawProvider } = await context.params;
  if (rawProvider !== "meta" && rawProvider !== "linkedin") {
    return NextResponse.json({ error: "Invalid social provider." }, { status: 400 });
  }
  try {
    const provider = rawProvider as SocialProvider;
    return NextResponse.json({
      authorizationUrl: providerAuthorizationUrl(provider, user.id),
    });
  } catch (error) {
    if (error instanceof SocialOAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unable to start social authorization." }, { status: 500 });
  }
}
