import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

function createDatabase(path) {
  const db = new Database(path);
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  return db;
}

test("SQLite authentication records persist across database reopen", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-auth-"));
  const path = join(directory, "auth.sqlite");
  const salt = randomBytes(16).toString("hex");
  const passwordHash = scryptSync("TestPass123", salt, 64).toString("hex");

  try {
    let db = createDatabase(path);
    db.prepare(`
      INSERT INTO users (id, name, email, password_salt, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run("user-1", "Test User", "test@example.com", salt, passwordHash, Date.now());
    db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
      .run("session-1", "user-1", Date.now() + 60_000);
    db.close();

    db = new Database(path);
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get("TEST@example.com");
    const session = db.prepare("SELECT * FROM sessions WHERE token = ?").get("session-1");
    assert.equal(user.name, "Test User");
    assert.ok(session);

    const storedHash = Buffer.from(user.password_hash, "hex");
    const expectedHash = scryptSync("TestPass123", user.password_salt, 64);
    assert.equal(timingSafeEqual(storedHash, expectedHash), true);
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("duplicate normalized email is rejected and logout deletes the session", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-auth-"));
  const path = join(directory, "auth.sqlite");

  try {
    const db = createDatabase(path);
    db.prepare(`
      INSERT INTO users (id, name, email, password_salt, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run("user-1", "Test User", "test@example.com", "salt", "hash", Date.now());
    db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
      .run("session-1", "user-1", Date.now() + 60_000);

    assert.throws(
      () => db.prepare(`
        INSERT INTO users (id, name, email, password_salt, password_hash, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run("user-2", "Other User", "TEST@example.com", "salt", "hash", Date.now()),
      (error) => error.code === "SQLITE_CONSTRAINT_UNIQUE",
    );

    db.prepare("DELETE FROM sessions WHERE token = ?").run("session-1");
    assert.equal(db.prepare("SELECT * FROM sessions WHERE token = ?").get("session-1"), undefined);
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
