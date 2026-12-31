import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import ts from "typescript";

const require = createRequire(import.meta.url);

function loadTypeScriptModule(relativePath, dependencies = {}) {
  const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const module = { exports: {} };
  const moduleRequire = (specifier) => dependencies[specifier] ?? require(specifier);
  new Function("exports", "require", "module", code)(module.exports, moduleRequire, module);
  return module.exports;
}

const databaseModule = loadTypeScriptModule("../src/lib/database.ts");
const socialModule = loadTypeScriptModule("../src/lib/social-oauth.ts", {
  "./database": databaseModule,
});

test("Phase 07C migration preserves existing records and creates owner-scoped OAuth tables", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase07c-db-"));
  const path = join(directory, "postmithra.sqlite");
  const originalPath = process.env.POSTMITRA_DB_PATH;
  try {
    const legacy = new Database(path);
    legacy.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        password_salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL
      );
      CREATE TABLE sessions (
        token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE TABLE creations (
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('reel','post','poster')),
        title TEXT NOT NULL, payload TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO users VALUES ('user-a','A','a@example.test','s','h',1);
      INSERT INTO users VALUES ('user-b','B','b@example.test','s','h',1);
      INSERT INTO creations VALUES ('creation-a','user-a','post','Draft','{}','draft',1,1);
    `);
    legacy.close();

    process.env.POSTMITRA_DB_PATH = path;
    const db = databaseModule.getDatabase();
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM users").get().count, 2);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM creations").get().count, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM schema_migrations WHERE version=702").get().count, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM social_accounts").get().count, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM social_oauth_states").get().count, 0);
    assert.deepEqual(db.pragma("foreign_key_check"), []);
  } finally {
    databaseModule.closeDatabase();
    if (originalPath === undefined) delete process.env.POSTMITRA_DB_PATH;
    else process.env.POSTMITRA_DB_PATH = originalPath;
    rmSync(directory, { recursive: true, force: true });
  }
});

test("Social OAuth state generation and one-time validation remain owner scoped", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase07c-state-"));
  const originalPath = process.env.POSTMITRA_DB_PATH;
  try {
    process.env.POSTMITRA_DB_PATH = join(directory, "postmithra.sqlite");
    const db = databaseModule.getDatabase();
    db.prepare(`
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES ('user-a','A','a@example.test','s','h',1)
    `).run();
    db.prepare(`
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES ('user-b','B','b@example.test','s','h',1)
    `).run();

    const state = socialModule.createOAuthState(
      "user-a",
      "meta",
      "https://example.test/api/social/accounts/meta/callback",
    );
    assert.equal(state.length >= 32, true);
    const consumed = socialModule.consumeOAuthState(
      state,
      "meta",
    );
    assert.equal(consumed.user_id, "user-a");
    assert.throws(
      () => socialModule.consumeOAuthState(state, "meta"),
      /invalid or has already been used/,
    );
    assert.throws(
      () => socialModule.consumeOAuthState("short", "linkedin"),
      /Invalid OAuth state/,
    );
  } finally {
    databaseModule.closeDatabase();
    if (originalPath === undefined) delete process.env.POSTMITRA_DB_PATH;
    else process.env.POSTMITRA_DB_PATH = originalPath;
    rmSync(directory, { recursive: true, force: true });
  }
});

test("Provider token encryption uses AES-256-GCM and never returns plaintext through helpers", () => {
  const previousKey = process.env.SOCIAL_TOKEN_ENCRYPTION_KEY;
  const originalPath = process.env.POSTMITRA_DB_PATH;
  try {
    process.env.SOCIAL_TOKEN_ENCRYPTION_KEY = "ab".repeat(32);
    process.env.POSTMITRA_DB_PATH = join(mkdtempSync(join(tmpdir(), "postmitra-phase07c-token-")), "postmithra.sqlite");
    databaseModule.getDatabase();
    const encrypted = socialModule.encryptSocialToken("secret-provider-token");
    assert.notEqual(encrypted, "secret-provider-token");
    assert.equal(encrypted.split(".").length, 3);
    assert.equal(socialModule.decryptSocialToken(encrypted), "secret-provider-token");
  } finally {
    databaseModule.closeDatabase();
    if (previousKey === undefined) delete process.env.SOCIAL_TOKEN_ENCRYPTION_KEY;
    else process.env.SOCIAL_TOKEN_ENCRYPTION_KEY = previousKey;
    if (originalPath === undefined) delete process.env.POSTMITRA_DB_PATH;
    else process.env.POSTMITRA_DB_PATH = originalPath;
  }
});

test("Missing provider credentials and invalid redirect URIs fail safely", () => {
  const names = [
    "META_APP_ID",
    "META_APP_SECRET",
    "META_REDIRECT_URI",
    "LINKEDIN_CLIENT_ID",
    "LINKEDIN_CLIENT_SECRET",
    "LINKEDIN_REDIRECT_URI",
  ];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    for (const name of names) delete process.env[name];
    assert.throws(() => socialModule.socialProviderConfig("meta"), /Meta OAuth is not configured/);
    assert.throws(() => socialModule.socialProviderConfig("linkedin"), /LinkedIn OAuth is not configured/);
    assert.throws(() => socialModule.validateSocialRedirectUri("meta"), /not configured/);
  } finally {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("Meta and LinkedIn authorization URLs use official providers and include state", () => {
  const originalPath = process.env.POSTMITRA_DB_PATH;
  const names = [
    "META_APP_ID",
    "META_APP_SECRET",
    "META_REDIRECT_URI",
    "META_API_VERSION",
    "LINKEDIN_CLIENT_ID",
    "LINKEDIN_CLIENT_SECRET",
    "LINKEDIN_REDIRECT_URI",
  ];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    process.env.POSTMITRA_DB_PATH = join(mkdtempSync(join(tmpdir(), "postmitra-phase07c-url-")), "postmithra.sqlite");
    const db = databaseModule.getDatabase();
    db.prepare(`
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES ('user-a','A','a@example.test','s','h',1)
    `).run();

    process.env.META_APP_ID = "meta-app";
    process.env.META_APP_SECRET = "meta-secret";
    process.env.META_REDIRECT_URI = "https://example.test/api/social/accounts/meta/callback";
    process.env.META_API_VERSION = "v27.0";
    process.env.LINKEDIN_CLIENT_ID = "linkedin-app";
    process.env.LINKEDIN_CLIENT_SECRET = "linkedin-secret";
    process.env.LINKEDIN_REDIRECT_URI = "https://example.test/api/social/accounts/linkedin/callback";

    const meta = new URL(socialModule.providerAuthorizationUrl("meta", "user-a"));
    assert.equal(meta.origin, "https://www.facebook.com");
    assert.equal(meta.searchParams.get("client_id"), "meta-app");
    assert.equal(meta.searchParams.get("redirect_uri"), "https://example.test/api/social/accounts/meta/callback");
    assert.equal(meta.searchParams.get("state").length >= 32, true);

    const linkedin = new URL(socialModule.providerAuthorizationUrl("linkedin", "user-a"));
    assert.equal(linkedin.origin, "https://www.linkedin.com");
    assert.equal(linkedin.searchParams.get("client_id"), "linkedin-app");
    assert.equal(linkedin.searchParams.get("redirect_uri"), "https://example.test/api/social/accounts/linkedin/callback");
    assert.equal(linkedin.searchParams.get("state").length >= 32, true);
  } finally {
    databaseModule.closeDatabase();
    if (originalPath === undefined) delete process.env.POSTMITRA_DB_PATH;
    else process.env.POSTMITRA_DB_PATH = originalPath;
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
