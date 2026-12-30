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
  status: "draft";
  created_at: number;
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
  return database;
}

export function closeDatabase() {
  if (database) {
    database.close();
    database = null;
  }
}
