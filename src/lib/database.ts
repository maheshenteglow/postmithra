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

export function closeDatabase() {
  if (database) {
    database.close();
    database = null;
  }
}
