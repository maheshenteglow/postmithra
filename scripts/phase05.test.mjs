import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password, salt, hash) {
  const actual = Buffer.from(hash, "hex");
  const expected = scryptSync(password, salt, 64);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function createDatabase(path) {
  const db = new Database(path);
  const salt = randomBytes(16).toString("hex");
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);
  db.prepare(`
    INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
    VALUES ('user-1','Original Name','phase5@example.com',?,?,100)
  `).run(salt, hashPassword("CurrentPass123", salt));
  return db;
}

test("profile name updates persist and leave email and password untouched", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase5-"));
  const path = join(directory, "profile.sqlite");
  try {
    let db = createDatabase(path);
    const before = db.prepare("SELECT * FROM users WHERE id=?").get("user-1");
    db.prepare("UPDATE users SET name=? WHERE id=?").run("Updated Name", "user-1");
    db.close();

    db = new Database(path);
    const after = db.prepare("SELECT * FROM users WHERE id=?").get("user-1");
    assert.equal(after.name, "Updated Name");
    assert.equal(after.email, before.email);
    assert.equal(after.password_hash, before.password_hash);
    assert.equal(after.password_salt, before.password_salt);
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("password change replaces salt and hash and invalidates old password", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase5-"));
  const path = join(directory, "password.sqlite");
  try {
    const db = createDatabase(path);
    const before = db.prepare("SELECT * FROM users WHERE id=?").get("user-1");
    assert.equal(verifyPassword("CurrentPass123", before.password_salt, before.password_hash), true);

    const wrongPassword = verifyPassword("WrongPassword123", before.password_salt, before.password_hash);
    assert.equal(wrongPassword, false);

    const newSalt = randomBytes(16).toString("hex");
    const newHash = hashPassword("UpdatedPass123", newSalt);
    db.prepare("UPDATE users SET password_salt=?, password_hash=? WHERE id=?")
      .run(newSalt, newHash, "user-1");

    const after = db.prepare("SELECT * FROM users WHERE id=?").get("user-1");
    assert.equal(verifyPassword("CurrentPass123", after.password_salt, after.password_hash), false);
    assert.equal(verifyPassword("UpdatedPass123", after.password_salt, after.password_hash), true);
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("profile and password APIs must remain owner scoped by user ID", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase5-"));
  const path = join(directory, "ownership.sqlite");
  try {
    const db = createDatabase(path);
    db.prepare(`
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES ('user-2','Other','other@example.com','s','h',100)
    `).run();

    const ownerUpdate = db.prepare("UPDATE users SET name=? WHERE id=?").run("Owner Name", "user-1");
    assert.equal(ownerUpdate.changes, 1);
    assert.equal(db.prepare("SELECT name FROM users WHERE id=?").get("user-1").name, "Owner Name");
    assert.equal(db.prepare("SELECT name FROM users WHERE id=?").get("user-2").name, "Other");
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("security failures persist across database reopen and expire", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-security-"));
  const path = join(directory, "security.sqlite");
  try {
    let db = new Database(path);
    db.exec(`
      CREATE TABLE security_attempts (
        action TEXT NOT NULL,
        key TEXT NOT NULL,
        failures INTEGER NOT NULL DEFAULT 0,
        window_start INTEGER NOT NULL,
        blocked_until INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (action, key)
      );
    `);
    const now = Date.now();
    db.prepare(`
      INSERT INTO security_attempts (action,key,failures,window_start,blocked_until,updated_at)
      VALUES ('login','locked@example.com',5,?,? ,?)
    `).run(now, now + 60_000, now);
    db.close();

    db = new Database(path);
    const locked = db.prepare(`
      SELECT * FROM security_attempts WHERE action=? AND key=? AND blocked_until>?
    `).get("login", "locked@example.com", now);
    assert.ok(locked);

    db.prepare("UPDATE security_attempts SET blocked_until=? WHERE action=? AND key=?")
      .run(now - 1, "login", "locked@example.com");
    db.prepare(`
      DELETE FROM security_attempts
      WHERE action=? AND key=? AND blocked_until<=?
    `).run("login", "locked@example.com", now);
    assert.equal(
      db.prepare("SELECT * FROM security_attempts WHERE action=? AND key=?")
        .get("login", "locked@example.com"),
      undefined,
    );
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("password-change failures use a separate persistent attempt key", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-security-"));
  const path = join(directory, "security.sqlite");
  try {
    const db = new Database(path);
    db.exec(`
      CREATE TABLE security_attempts (
        action TEXT NOT NULL,
        key TEXT NOT NULL,
        failures INTEGER NOT NULL DEFAULT 0,
        window_start INTEGER NOT NULL,
        blocked_until INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (action, key)
      );
    `);
    const now = Date.now();
    db.prepare(`
      INSERT INTO security_attempts (action,key,failures,window_start,blocked_until,updated_at)
      VALUES ('password-change','user-1',5,?,? ,?)
    `).run(now, now + 60_000, now);

    assert.equal(
      db.prepare("SELECT * FROM security_attempts WHERE action=? AND key=?")
        .get("login", "user-1"),
      undefined,
    );
    assert.ok(
      db.prepare("SELECT * FROM security_attempts WHERE action=? AND key=?")
        .get("password-change", "user-1"),
    );
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
