import { randomBytes } from "node:crypto";
import { getDatabase } from "./database";
import {
  decryptSocialToken,
  encryptSocialToken,
  providerJson,
  SocialOAuthError,
  socialProviderConfig,
  type SocialProvider,
} from "./social-oauth";

type OAuthCallbackInput = {
  code: string;
  redirectUri: string;
  userId: string;
};

function upsertAccount(
  userId: string,
  provider: SocialProvider,
  providerAccountId: string,
  accountName: string,
  accountType: "facebook_page" | "instagram_professional" | "linkedin_member" | "linkedin_organization",
  scopes: string[],
  accessToken: string,
  refreshToken: string | null,
  expiresAt: number | null,
) {
  const db = getDatabase();
  const existing = db.prepare(`
    SELECT id FROM social_accounts
    WHERE user_id = ? AND provider = ? AND provider_account_id = ?
  `).get(userId, provider, providerAccountId) as { id: string } | undefined;
  const id = existing?.id || randomBytes(16).toString("hex");
  const now = Date.now();
  const scopesText = scopes.join(" ");

  const save = db.transaction(() => {
    if (existing) {
      db.prepare(`
        UPDATE social_accounts
        SET account_name = ?, account_type = ?, token_expires_at = ?, scopes = ?,
          connection_status = 'connected', updated_at = ?
        WHERE id = ? AND user_id = ?
      `).run(accountName, accountType, expiresAt, scopesText, now, id, userId);
    } else {
      db.prepare(`
        INSERT INTO social_accounts
          (id, user_id, provider, provider_account_id, account_name, account_type,
           token_expires_at, scopes, connection_status, connected_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'connected', ?, ?)
      `).run(
        id,
        userId,
        provider,
        providerAccountId,
        accountName,
        accountType,
        expiresAt,
        scopesText,
        now,
        now,
      );
    }
    db.prepare(`
      INSERT INTO social_account_tokens
        (account_id, access_token_encrypted, refresh_token_encrypted, encryption_version, updated_at)
      VALUES (?, ?, ?, 1, ?)
      ON CONFLICT(account_id) DO UPDATE SET
        access_token_encrypted = excluded.access_token_encrypted,
        refresh_token_encrypted = excluded.refresh_token_encrypted,
        updated_at = excluded.updated_at
    `).run(
      id,
      encryptSocialToken(accessToken),
      refreshToken ? encryptSocialToken(refreshToken) : null,
      now,
    );
    db.prepare("DELETE FROM social_account_permissions WHERE account_id = ?").run(id);
    const permissionInsert = db.prepare(`
      INSERT INTO social_account_permissions (account_id, permission, granted, updated_at)
      VALUES (?, ?, 1, ?)
    `);
    for (const scope of scopes) permissionInsert.run(id, scope, now);
  });
  save();
  return id;
}

export async function completeMetaCallback(input: OAuthCallbackInput) {
  const config = socialProviderConfig("meta");
  if (config.redirectUri !== input.redirectUri) {
    throw new SocialOAuthError("OAuth callback redirect URI does not match configuration.", 400);
  }
  if (!/^[a-zA-Z0-9._~-]{10,1024}$/.test(input.code)) {
    throw new SocialOAuthError("The authorization code is invalid.", 400);
  }

  const tokenParams = new URLSearchParams({
    client_id: String(config.appId),
    redirect_uri: input.redirectUri,
    client_secret: String(config.appSecret),
    code: input.code,
  });
  const shortToken = await providerJson(
    `https://graph.facebook.com/${config.apiVersion}/oauth/access_token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenParams,
      cache: "no-store",
    },
  );
  const shortAccessToken = String(shortToken.access_token || "");
  if (!shortAccessToken) throw new SocialOAuthError("Meta did not return an access token.", 502);

  const longParams = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: String(config.appId),
    client_secret: String(config.appSecret),
    fb_exchange_token: shortAccessToken,
  });
  let accessToken = shortAccessToken;
  let expiresAt: number | null = null;
  try {
    const longToken = await providerJson(
      `https://graph.facebook.com/${config.apiVersion}/oauth/access_token?${longParams.toString()}`,
      { method: "GET", cache: "no-store" },
    );
    if (typeof longToken.access_token === "string" && longToken.access_token) {
      accessToken = longToken.access_token;
    }
    if (typeof longToken.expires_in === "number") {
      expiresAt = Date.now() + longToken.expires_in * 1000;
    }
  } catch {
    // A page token may still be obtained from the short-lived user token.
  }

  const me = await providerJson(
    `https://graph.facebook.com/${config.apiVersion}/me?fields=id,name&access_token=${encodeURIComponent(accessToken)}`,
    { method: "GET", cache: "no-store" },
  );

  const pages = await providerJson(
    `https://graph.facebook.com/${config.apiVersion}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}&limit=100&access_token=${encodeURIComponent(accessToken)}`,
    { method: "GET", cache: "no-store" },
  );
  const data = Array.isArray(pages.data) ? pages.data as Array<Record<string, unknown>> : [];
  const saved: string[] = [];
  const scopes = [
    "email",
    "public_profile",
    "pages_show_list",
    "pages_read_engagement",
    "instagram_basic",
    "business_management",
  ];

  for (const page of data) {
    const pageId = String(page.id || "");
    const pageName = String(page.name || "Facebook Page");
    const pageToken = String(page.access_token || "");
    if (!pageId || !pageToken) continue;
    saved.push(upsertAccount(
      input.userId,
      "meta",
      pageId,
      pageName,
      "facebook_page",
      scopes,
      pageToken,
      null,
      expiresAt,
    ));

    const instagram = page.instagram_business_account as Record<string, unknown> | undefined;
    const instagramId = String(instagram?.id || "");
    if (instagramId) {
      const instagramName = String(instagram?.username || instagram?.name || "Instagram Professional");
      saved.push(upsertAccount(
        input.userId,
        "meta",
        instagramId,
        instagramName,
        "instagram_professional",
        scopes,
        pageToken,
        null,
        expiresAt,
      ));
    }
  }

  return {
    provider: "meta" as const,
    verifiedIdentity: typeof me.name === "string" ? me.name : "Meta account",
    accountIds: saved,
  };
}

export async function completeLinkedInCallback(input: OAuthCallbackInput) {
  const config = socialProviderConfig("linkedin");
  if (config.redirectUri !== input.redirectUri) {
    throw new SocialOAuthError("OAuth callback redirect URI does not match configuration.", 400);
  }
  if (!/^[a-zA-Z0-9._~-]{10,1024}$/.test(input.code)) {
    throw new SocialOAuthError("The authorization code is invalid.", 400);
  }
  const tokenParams = new URLSearchParams({
    grant_type: "authorization_code",
    code: input.code,
    client_id: String(config.clientId),
    client_secret: String(config.clientSecret),
    redirect_uri: input.redirectUri,
  });
  const token = await providerJson("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: tokenParams,
    cache: "no-store",
  });
  const accessToken = String(token.access_token || "");
  const refreshToken = typeof token.refresh_token === "string" ? token.refresh_token : null;
  if (!accessToken) throw new SocialOAuthError("LinkedIn did not return an access token.", 502);
  const expiresIn = typeof token.expires_in === "number" ? token.expires_in : null;
  const expiresAt = expiresIn ? Date.now() + expiresIn * 1000 : null;
  const scopes = ["openid", "profile", "email", "offline_access"];

  let member: Record<string, unknown>;
  try {
    member = await providerJson("https://api.linkedin.com/v2/userinfo", {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch {
    throw new SocialOAuthError("LinkedIn returned no verifiable member identity.", 502);
  }
  const memberId = String(member.sub || "");
  if (!memberId) throw new SocialOAuthError("LinkedIn returned no member identity.", 502);
  const memberName = String(member.name || member.email || "LinkedIn Member");
  const accountIds = [
    upsertAccount(
      input.userId,
      "linkedin",
      memberId,
      memberName,
      "linkedin_member",
      scopes,
      accessToken,
      refreshToken,
      expiresAt,
    ),
  ];

  // Organization identities are queried only when LinkedIn granted the permission.
  try {
    const organizations = await providerJson(
      "https://api.linkedin.com/v2/organizationalEntityAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "X-Restli-Protocol-Version": "2.0.0",
        },
        cache: "no-store",
      },
    );
    const elements = Array.isArray(organizations.elements)
      ? organizations.elements as Array<Record<string, unknown>>
      : [];
    for (const element of elements) {
      const urn = String(element.organization || "");
      if (!urn) continue;
      const organizationId = urn.replace(/^urn:li:organization:/, "");
      if (!organizationId) continue;
      accountIds.push(upsertAccount(
        input.userId,
        "linkedin",
        organizationId,
        `LinkedIn Organization ${organizationId}`,
        "linkedin_organization",
        ["r_organization_social", "w_organization_social"],
        accessToken,
        refreshToken,
        expiresAt,
      ));
    }
  } catch {
    // Missing organization permissions are an external/provider limitation, not a failed member connection.
  }

  return {
    provider: "linkedin" as const,
    verifiedIdentity: memberName,
    accountIds,
  };
}

export async function refreshSocialAccount(userId: string, accountId: string) {
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(accountId)) {
    throw new SocialOAuthError("Invalid social account.", 404);
  }
  const db = getDatabase();
  const account = db.prepare(`
    SELECT id, provider, provider_account_id, account_name, account_type, scopes
    FROM social_accounts
    WHERE id = ? AND user_id = ? AND connection_status != 'disconnected'
  `).get(accountId, userId) as
    | {
        id: string;
        provider: SocialProvider;
        provider_account_id: string;
        account_name: string;
        account_type: "facebook_page" | "instagram_professional" | "linkedin_member" | "linkedin_organization";
        scopes: string;
      }
    | undefined;
  if (!account) throw new SocialOAuthError("Social account not found.", 404);
  const tokens = db.prepare(`
    SELECT access_token_encrypted, refresh_token_encrypted
    FROM social_account_tokens
    WHERE account_id = ?
  `).get(accountId) as
    | { access_token_encrypted: string; refresh_token_encrypted: string | null }
    | undefined;
  if (!tokens) throw new SocialOAuthError("The stored token is missing. Reconnect this account.", 409);

  if (account.provider === "linkedin") {
    if (!tokens.refresh_token_encrypted) {
      throw new SocialOAuthError("LinkedIn requires reconnecting to obtain a refresh token.", 409);
    }
    const config = socialProviderConfig("linkedin");
    const refreshToken = decryptSocialToken(tokens.refresh_token_encrypted);
    const params = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: String(config.clientId),
      client_secret: String(config.clientSecret),
    });
    const token = await providerJson("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
      cache: "no-store",
    });
    const accessToken = String(token.access_token || "");
    if (!accessToken) throw new SocialOAuthError("LinkedIn did not return a refreshed token.", 502);
    const nextRefreshToken = typeof token.refresh_token === "string" ? token.refresh_token : refreshToken;
    const expiresAt = typeof token.expires_in === "number"
      ? Date.now() + token.expires_in * 1000
      : null;
    upsertAccount(
      userId,
      "linkedin",
      account.provider_account_id,
      account.account_name,
      account.account_type,
      account.scopes.split(" ").filter(Boolean),
      accessToken,
      nextRefreshToken,
      expiresAt,
    );
    return;
  }

  const accessToken = decryptSocialToken(tokens.access_token_encrypted);
  const config = socialProviderConfig("meta");
  const params = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: String(config.appId),
    client_secret: String(config.appSecret),
    fb_exchange_token: accessToken,
  });
  const token = await providerJson(
    `https://graph.facebook.com/${config.apiVersion}/oauth/access_token?${params.toString()}`,
    { method: "GET", cache: "no-store" },
  );
  const nextToken = typeof token.access_token === "string" ? token.access_token : "";
  if (!nextToken) throw new SocialOAuthError("Meta did not return a refreshed token.", 502);
  const expiresAt = typeof token.expires_in === "number"
    ? Date.now() + token.expires_in * 1000
    : null;
  upsertAccount(
    userId,
    "meta",
    account.provider_account_id,
    account.account_name,
    account.account_type,
    account.scopes.split(" ").filter(Boolean),
    nextToken,
    null,
    expiresAt,
  );
}
