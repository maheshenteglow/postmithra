import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { consumeOAuthState, SocialOAuthError, validateSocialRedirectUri } from "@/lib/social-oauth";
import { completeLinkedInCallback, completeMetaCallback } from "@/lib/social-providers";

export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider: rawProvider } = await context.params;
  if (rawProvider !== "meta" && rawProvider !== "linkedin") {
    return NextResponse.redirect(new URL("/dashboard/social-accounts?oauth=error", request.url));
  }
  const provider = rawProvider;
  const url = new URL(request.url);
  const state = url.searchParams.get("state") || "";
  const code = url.searchParams.get("code") || "";
  const providerError = url.searchParams.get("error");

  if (providerError) {
    return NextResponse.redirect(
      new URL("/dashboard/social-accounts?oauth=cancelled", request.url),
    );
  }
  if (!code) {
    return NextResponse.redirect(
      new URL("/dashboard/social-accounts?oauth=missing-code", request.url),
    );
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    const stateRow = consumeOAuthState(state, provider);
    if (stateRow.user_id !== user.id) {
      throw new SocialOAuthError("The OAuth connection belongs to another account.", 403);
    }
    const redirectUri = validateSocialRedirectUri(provider);
    if (stateRow.redirect_uri !== redirectUri) {
      throw new SocialOAuthError("OAuth callback redirect URI mismatch.", 400);
    }
    const result = provider === "meta"
      ? await completeMetaCallback({ code, redirectUri, userId: user.id })
      : await completeLinkedInCallback({ code, redirectUri, userId: user.id });
    if (result.accountIds.length === 0) {
      return NextResponse.redirect(
        new URL("/dashboard/social-accounts?oauth=no-accounts", request.url),
      );
    }
    return NextResponse.redirect(
      new URL(`/dashboard/social-accounts?oauth=connected&provider=${provider}`, request.url),
    );
  } catch (error) {
    if (error instanceof SocialOAuthError && error.status === 403) {
      return NextResponse.redirect(
        new URL("/dashboard/social-accounts?oauth=ownership-error", request.url),
      );
    }
    return NextResponse.redirect(
      new URL("/dashboard/social-accounts?oauth=error", request.url),
    );
  }
}
