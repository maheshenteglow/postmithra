import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { getDatabase, type StoredSocialAccount } from "./database";

export type SocialProvider = "meta" | "linkedin";
export type SocialAccountPublic = Omit<StoredSocialAccount, "user_id"> & {
  permissions: string[];
};

const STATE_SECONDS = 10 * 60;

export class SocialOAuthError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

function trimEnv(name: string) {
  return process.env[name]?.trim() || "";
}

function encryptionKey() {
  const configured = trimEnv("SOCIAL_TOKEN_ENCRYPTION_KEY");
  if (!configured) throw new SocialOAuthError("Social token encryption is not configured.", 503);

  let key: Buffer;
  if (/^[a-f\d]{64}$/i.test(configured)) {
    key = Buffer.from(configured, "hex");
  } else {
    try {
      key = Buffer.from(configured, "base64");
      if (key.length !== 32) throw new Error("invalid key");
    } catch {
      throw new SocialOAuthError(
        "SOCIAL_TOKEN_ENCRYPTION_KEY must be 32 bytes encoded as hex or base64.",
        503,
      );
    }
  }
  if (key.length !== 32) {
    throw new SocialOAuthError("SOCIAL_TOKEN_ENCRYPTION_KEY must be 32 bytes.", 503);
  }
  return key;
}

export function encryptSocialToken(token: string) {
  if (!token) throw new SocialOAuthError("Provider returned no access token.", 502);
  const key = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

export function decryptSocialToken(value: string) {
  const key = encryptionKey();
  const parts = value.split(".");
  if (parts.length !== 3) throw new SocialOAuthError("Stored token is invalid.", 500);
  const iv = Buffer.from(parts[0], "base64");
  const tag = Buffer.from(parts[1], "base64");
  const encrypted = Buffer.from(parts[2], "base64");
  if (iv.length !== 12 || tag.length !== 16) {
    throw new SocialOAuthError("Stored token is invalid.", 500);
  }
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

export function socialProviderConfig(provider: SocialProvider) {
  if (provider === "meta") {
    const appId = trimEnv("META_APP_ID");
    const appSecret = trimEnv("META_APP_SECRET");
    const redirectUri = trimEnv("META_REDIRECT_URI");
    const apiVersion = trimEnv("META_API_VERSION") || "v27.0";
    if (!appId || !appSecret || !redirectUri) {
      throw new SocialOAuthError("Meta OAuth is not configured.", 503);
    }
    if (!/^v\d+\.\d+$/.test(apiVersion)) {
      throw new SocialOAuthError("META_API_VERSION must use a valid Graph API version.", 503);
    }
    return { appId, appSecret, redirectUri, apiVersion };
  }

  const clientId = trimEnv("LINKEDIN_CLIENT_ID");
  const clientSecret = trimEnv("LINKEDIN_CLIENT_SECRET");
  const redirectUri = trimEnv("LINKEDIN_REDIRECT_URI");
  if (!clientId || !clientSecret || !redirectUri) {
    throw new SocialOAuthError("LinkedIn OAuth is not configured.", 503);
  }
  return { clientId, clientSecret, redirectUri };
}

export function validateSocialRedirectUri(provider: SocialProvider) {
  const redirectUri =
    provider === "meta"
      ? trimEnv("META_REDIRECT_URI")
      : trimEnv("LINKEDIN_REDIRECT_URI");
  if (!redirectUri) throw new SocialOAuthError("OAuth redirect URI is not configured.", 503);

  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    throw new SocialOAuthError("OAuth redirect URI is invalid.", 503);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SocialOAuthError("OAuth redirect URI must use HTTP or HTTPS.", 503);
  }
  if (url.username || url.password || url.hash || url.search) {
    throw new SocialOAuthError("OAuth redirect URI cannot contain credentials or URL parameters.", 503);
  }
  if (url.protocol === "http:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new SocialOAuthError("HTTP OAuth redirect URIs are only allowed for local development.", 503);
  }
  return url.toString();
}

export function createOAuthState(
  userId: string,
  provider: SocialProvider,
  redirectUri: string,
) {
  const state = randomBytes(32).toString("base64url");
  const now = Date.now();
  getDatabase().prepare(`
    INSERT INTO social_oauth_states
      (state, user_id, provider, redirect_uri, status, expires_at, created_at)
    VALUES (?, ?, ?, ?, 'pending', ?, ?)
  `).run(state, userId, provider, redirectUri, now + STATE_SECONDS * 1000, now);
  return state;
}

export function consumeOAuthState(state: string, provider: SocialProvider) {
  if (!state || state.length < 32 || state.length > 512) {
    throw new SocialOAuthError("Invalid OAuth state.", 400);
  }
  const now = Date.now();
  const row = getDatabase().prepare(`
    SELECT state, user_id, provider, redirect_uri, status, expires_at
    FROM social_oauth_states
    WHERE state = ?
  `).get(state) as
    | {
        state: string;
        user_id: string;
        provider: SocialProvider;
        redirect_uri: string;
        status: string;
        expires_at: number;
      }
    | undefined;
  if (!row) throw new SocialOAuthError("OAuth state is invalid or has already been used.", 400);
  if (row.provider !== provider) throw new SocialOAuthError("OAuth provider mismatch.", 400);
  if (row.status === "used") {
    throw new SocialOAuthError("OAuth state is invalid or has already been used.", 400);
  }
  if (row.status !== "pending" || row.expires_at <= now) {
    throw new SocialOAuthError("OAuth state has expired.", 400);
  }
  getDatabase().prepare(
    "UPDATE social_oauth_states SET status = 'used' WHERE state = ?",
  ).run(state);
  return row;
}

export function providerAuthorizationUrl(provider: SocialProvider, userId: string) {
  const redirectUri = validateSocialRedirectUri(provider);
  const state = createOAuthState(userId, provider, redirectUri);

  if (provider === "meta") {
    const config = socialProviderConfig("meta");
    const params = new URLSearchParams({
      client_id: String(config.appId),
      redirect_uri: redirectUri,
      response_type: "code",
      state,
      scope: [
        "email",
        "public_profile",
        "pages_show_list",
        "pages_read_engagement",
        "instagram_basic",
        "business_management",
      ].join(","),
    });
    return `https://www.facebook.com/${config.apiVersion}/dialog/oauth?${params.toString()}`;
  }

  const config = socialProviderConfig("linkedin");
  const params = new URLSearchParams({
    response_type: "code",
    client_id: String(config.clientId),
    redirect_uri: redirectUri,
    state,
    scope: "openid profile email offline_access",
  });
  return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
}

export async function providerJson(url: string, init: RequestInit) {
  const response = await fetch(url, init);
  const text = await response.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) as Record<string, unknown> : {};
  } catch {
    throw new SocialOAuthError("The social provider returned an invalid response.", 502);
  }
  if (!response.ok) {
    throw new SocialOAuthError("The social provider rejected the request.", 502);
  }
  if (json.error) {
    throw new SocialOAuthError("The social provider rejected the authorization.", 502);
  }
  return json;
}

export function listSocialAccounts(userId: string): SocialAccountPublic[] {
  const accounts = getDatabase().prepare(`
    SELECT id, user_id, provider, provider_account_id, account_name, account_type,
      token_expires_at, scopes, connection_status, connected_at, updated_at
    FROM social_accounts
    WHERE user_id = ?
    ORDER BY updated_at DESC, account_name COLLATE NOCASE ASC
  `).all(userId) as StoredSocialAccount[];

  return accounts.map((account) => {
    const permissions = getDatabase().prepare(`
      SELECT permission
      FROM social_account_permissions
      WHERE account_id = ? AND granted = 1
      ORDER BY permission
    `).all(account.id) as Array<{ permission: string }>;
    return {
      id: account.id,
      provider: account.provider,
      provider_account_id: account.provider_account_id,
      account_name: account.account_name,
      account_type: account.account_type,
      token_expires_at: account.token_expires_at,
      scopes: account.scopes,
      connection_status: account.connection_status,
      connected_at: account.connected_at,
      updated_at: account.updated_at,
      permissions: permissions.map((row) => row.permission),
    };
  });
}

export function markExpiredAccounts(userId: string) {
  const now = Date.now();
  getDatabase().prepare(`
    UPDATE social_accounts
    SET connection_status = 'expired', updated_at = ?
    WHERE user_id = ? AND connection_status = 'connected'
      AND token_expires_at IS NOT NULL AND token_expires_at <= ?
  `).run(now, userId, now);
}

export function disconnectSocialAccount(userId: string, accountId: string) {
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(accountId)) {
    throw new SocialOAuthError("Invalid social account.", 404);
  }
  const db = getDatabase();
  const account = db.prepare(`
    SELECT id FROM social_accounts WHERE id = ? AND user_id = ?
  `).get(accountId, userId) as { id: string } | undefined;
  if (!account) throw new SocialOAuthError("Social account not found.", 404);

  const remove = db.transaction(() => {
    db.prepare("DELETE FROM social_account_tokens WHERE account_id = ?").run(accountId);
    db.prepare("DELETE FROM social_account_permissions WHERE account_id = ?").run(accountId);
    db.prepare(`
      UPDATE social_accounts
      SET connection_status = 'disconnected', token_expires_at = NULL, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(Date.now(), accountId, userId);
  });
  remove();
}

export function socialAccountFingerprint(parts: Array<string | number>) {
  return createHash("sha256").update(parts.join(":")).digest("hex").slice(0, 32);
}
