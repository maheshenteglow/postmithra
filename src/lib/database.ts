import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";

export type StoredUser = {
  id: string;
  name: string;
  email: string;
  password_salt: string;
  password_hash: string;
  created_at: number;
};

export type StoredSession = {
  token: string;
  user_id: string;
  expires_at: number;
};

export type StoredCreation = {
  id: string;
  user_id: string;
  type: "reel" | "post" | "poster";
  title: string;
  payload: string;
  created_at: number;
  updated_at: number;
  status: "draft" | "scheduled" | "archived";
  scheduled_at: number | null;
  timezone: string | null;
  channel: string | null;
  notes: string | null;
};

export type StoredMediaAsset = {
  id: string;
  user_id: string;
  original_name: string;
  mime_type: "image/jpeg" | "image/png" | "image/webp";
  size_bytes: number;
  storage_name: string;
  created_at: number;
};

export type StoredSocialAccount = {
  id: string;
  user_id: string;
  provider: "meta" | "linkedin";
  provider_account_id: string;
  account_name: string;
  account_type: "facebook_page" | "instagram_professional" | "linkedin_member" | "linkedin_organization";
  token_expires_at: number | null;
  scopes: string;
  connection_status: "connected" | "expired" | "revoked" | "disconnected";
  connected_at: number;
  updated_at: number;
};

let database: Database.Database | null = null;

function databasePath() {
  const configuredPath = process.env.POSTMITRA_DB_PATH;
  if (configuredPath) {
    return isAbsolute(configuredPath) ? configuredPath : resolve(process.cwd(), configuredPath);
  }
  return resolve(process.cwd(), "data", "postmithra.sqlite");
}

export function getDatabase() {
  if (database) return database;

  const path = databasePath();
  mkdirSync(dirname(path), { recursive: true });
  database = new Database(path);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS security_attempts (
      action TEXT NOT NULL,
      key TEXT NOT NULL,
      failures INTEGER NOT NULL DEFAULT 0,
      window_start INTEGER NOT NULL,
      blocked_until INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (action, key)
    );

    CREATE INDEX IF NOT EXISTS idx_security_attempts_blocked_until
      ON security_attempts(blocked_until);

    CREATE TABLE IF NOT EXISTS creations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('reel', 'post', 'poster')),
      title TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status = 'draft'),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_creations_user_updated
      ON creations(user_id, updated_at DESC);
  `);
  migratePhase06(database);
  migratePhase07B(database);
  migratePhase07C(database);
  return database;
}

function migratePhase06(db: Database.Database) {
  const creationTable = db.prepare(
    "SELECT sql FROM sqlite_master WHERE type='table' AND name='creations'",
  ).get() as { sql: string } | undefined;

  if (creationTable?.sql && creationTable.sql.includes("CHECK (status = 'draft')")) {
    db.pragma("foreign_keys = OFF");
    db.exec("BEGIN EXCLUSIVE");
    try {
      db.exec(`
        CREATE TABLE creations_phase06_new (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          type TEXT NOT NULL CHECK (type IN ('reel', 'post', 'poster')),
          title TEXT NOT NULL,
          payload TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'draft'
            CHECK (status IN ('draft', 'scheduled', 'archived')),
          scheduled_at INTEGER,
          timezone TEXT,
          channel TEXT,
          notes TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `.replace("NOT NOT", "NOT"));
      db.exec(`
        INSERT INTO creations_phase06_new
          (id, user_id, type, title, payload, status, scheduled_at, timezone, channel, notes, created_at, updated_at)
        SELECT id, user_id, type, title, payload, 'draft', NULL, NULL, NULL, NULL, created_at, updated_at
        FROM creations
      `);
      db.exec("DROP TABLE creations");
      db.exec("ALTER TABLE creations_phase06_new RENAME TO creations");
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    } finally {
      db.pragma("foreign_keys = ON");
    }
  } else if (creationTable) {
    const columns = db.prepare("PRAGMA table_info(creations)").all() as Array<{ name: string }>;
    const names = new Set(columns.map((column) => column.name));
    if (!names.has("status")) db.exec("ALTER TABLE creations ADD COLUMN status TEXT NOT NULL DEFAULT 'draft'");
    if (!names.has("scheduled_at")) db.exec("ALTER TABLE creations ADD COLUMN scheduled_at INTEGER");
    if (!names.has("timezone")) db.exec("ALTER TABLE creations ADD COLUMN timezone TEXT");
    if (!names.has("channel")) db.exec("ALTER TABLE creations ADD COLUMN channel TEXT");
    if (!names.has("notes")) db.exec("ALTER TABLE creations ADD COLUMN notes TEXT");
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_creations_user_status
      ON creations(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_creations_user_scheduled
      ON creations(user_id, scheduled_at);
    CREATE TABLE IF NOT EXISTS creation_status_history (
      id TEXT PRIMARY KEY,
      creation_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      note TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (creation_id) REFERENCES creations(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_creation_status_history
      ON creation_status_history(creation_id, created_at);

    CREATE TABLE IF NOT EXISTS ai_usage (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      operation TEXT NOT NULL,
      tone TEXT,
      length TEXT,
      variations INTEGER NOT NULL,
      success INTEGER NOT NULL,
      input_tokens INTEGER,
      output_tokens INTEGER,
      error_code TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_ai_usage_user_created
      ON ai_usage(user_id, created_at DESC);
  `);
}

function migratePhase07B(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `);
  const migration = db.prepare(
    "SELECT version FROM schema_migrations WHERE version = ?",
  ).get(701);
  if (migration) return;

  const applyMigration = db.transaction(() => {
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_creations_id_user
        ON creations(id, user_id);

      CREATE TABLE media_assets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        original_name TEXT NOT NULL,
        mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
        size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
        storage_name TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE UNIQUE INDEX idx_media_assets_id_user ON media_assets(id, user_id);
      CREATE INDEX idx_media_assets_user_created
        ON media_assets(user_id, created_at DESC);
      CREATE INDEX idx_media_assets_user_name
        ON media_assets(user_id, original_name COLLATE NOCASE);

      CREATE TABLE creation_media (
        creation_id TEXT NOT NULL,
        media_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (creation_id, media_id),
        FOREIGN KEY (creation_id, user_id)
          REFERENCES creations(id, user_id) ON DELETE CASCADE,
        FOREIGN KEY (media_id, user_id)
          REFERENCES media_assets(id, user_id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX idx_creation_media_user ON creation_media(user_id, creation_id);

      CREATE TABLE poster_designs (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        creation_id TEXT NOT NULL UNIQUE,
        source_media_id TEXT,
        export_media_id TEXT NOT NULL,
        design_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (creation_id, user_id)
          REFERENCES creations(id, user_id) ON DELETE CASCADE,
        FOREIGN KEY (source_media_id, user_id)
          REFERENCES media_assets(id, user_id) ON DELETE CASCADE,
        FOREIGN KEY (export_media_id, user_id)
          REFERENCES media_assets(id, user_id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX idx_poster_designs_user_updated
        ON poster_designs(user_id, updated_at DESC);

      CREATE TABLE api_rate_limits (
        action TEXT NOT NULL,
        user_id TEXT NOT NULL,
        window_start INTEGER NOT NULL,
        request_count INTEGER NOT NULL CHECK (request_count > 0),
        PRIMARY KEY (action, user_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);
    db.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)").run(701, Date.now());
  });
  applyMigration();
}

function migratePhase07C(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `);
  const migration = db.prepare(
    "SELECT version FROM schema_migrations WHERE version = ?",
  ).get(702);
  if (migration) return;

  const applyMigration = db.transaction(() => {
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_id_owner
        ON users(id);

      CREATE TABLE social_oauth_states (
        state TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        provider TEXT NOT NULL
          CHECK (provider IN ('meta', 'linkedin')),
        redirect_uri TEXT NOT NULL,
        code_verifier TEXT,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'used', 'expired')),
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX idx_social_oauth_states_user
        ON social_oauth_states(user_id, created_at DESC);

      CREATE TABLE social_accounts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        provider TEXT NOT NULL
          CHECK (provider IN ('meta', 'linkedin')),
        provider_account_id TEXT NOT NULL,
        account_name TEXT NOT NULL,
        account_type TEXT NOT NULL
          CHECK (account_type IN (
            'facebook_page',
            'instagram_professional',
            'linkedin_member',
            'linkedin_organization'
          )),
        token_expires_at INTEGER,
        scopes TEXT NOT NULL,
        connection_status TEXT NOT NULL DEFAULT 'connected'
          CHECK (connection_status IN ('connected', 'expired', 'revoked', 'disconnected')),
        connected_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE (user_id, provider, provider_account_id)
      );
      CREATE INDEX idx_social_accounts_user_updated
        ON social_accounts(user_id, updated_at DESC);

      CREATE TABLE social_account_tokens (
        account_id TEXT PRIMARY KEY,
        access_token_encrypted TEXT NOT NULL,
        refresh_token_encrypted TEXT,
        encryption_version INTEGER NOT NULL DEFAULT 1,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (account_id) REFERENCES social_accounts(id) ON DELETE CASCADE
      );

      CREATE TABLE social_account_permissions (
        account_id TEXT NOT NULL,
        permission TEXT NOT NULL,
        granted INTEGER NOT NULL DEFAULT 1
          CHECK (granted IN (0, 1)),
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (account_id, permission),
        FOREIGN KEY (account_id) REFERENCES social_accounts(id) ON DELETE CASCADE
      );
    `);
    db.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)").run(702, Date.now());
  });
  applyMigration();
}

export function closeDatabase() {
  if (database) {
    database.close();
    database = null;
  }
}
