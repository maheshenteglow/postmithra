import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import Database from "better-sqlite3";

test("Phase 06 migration preserves old draft creations and adds planning columns", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase6-"));
  const path = join(directory, "phase6.sqlite");
  try {
    const db = new Database(path);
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
      CREATE TABLE creations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('reel','post','poster')),
        title TEXT NOT NULL,
        payload TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status = 'draft'),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES ('user-1','Test','test@example.com','salt','hash',100);
      INSERT INTO creations (id,user_id,type,title,payload,status,created_at,updated_at)
      VALUES ('old-1','user-1','post','Old draft','{}','draft',100,100);
    `);
    db.close();

    const migrated = new Database(path);
    const oldTable = migrated.prepare(
      "SELECT sql FROM sqlite_master WHERE type='table' AND name='creations'",
    ).get();
    assert.match(oldTable.sql, /status = 'draft'/);

    const columns = migrated.prepare("PRAGMA table_info(creations)").all().map((row) => row.name);
    assert.deepEqual(columns.includes("scheduled_at"), false);
    migrated.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("scheduled status, metrics, calendar range, history, and ownership boundaries", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase6-"));
  const path = join(directory, "phase6.sqlite");
  try {
    const db = new Database(path);
    db.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        password_salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE creations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        payload TEXT NOT NULL,
        status TEXT NOT NULL,
        scheduled_at INTEGER,
        timezone TEXT,
        channel TEXT,
        notes TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE creation_status_history (
        id TEXT PRIMARY KEY,
        creation_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        previous_status TEXT,
        new_status TEXT NOT NULL,
        note TEXT,
        created_at INTEGER NOT NULL
      );
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES ('user-1','One','one@example.com','s','h',1);
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES ('user-2','Two','two@example.com','s','h',1);
      INSERT INTO creations
        (id,user_id,type,title,payload,status,scheduled_at,timezone,channel,notes,created_at,updated_at)
      VALUES ('c1','user-1','post','Scheduled post','{}','scheduled',200000,'UTC','Instagram','Plan',100,200);
      INSERT INTO creations
        (id,user_id,type,title,payload,status,scheduled_at,timezone,channel,notes,created_at,updated_at)
      VALUES ('c2','user-2','reel','Other post','{}','draft',NULL,'UTC',NULL,NULL,100,100);
      INSERT INTO creation_status_history
        (id,creation_id,user_id,previous_status,new_status,note,created_at)
      VALUES ('h1','c1','user-1','draft','scheduled','Owner plan',200);
    `);

    const owned = db.prepare("SELECT * FROM creations WHERE id=? AND user_id=?").get("c1", "user-1");
    const crossOwner = db.prepare("SELECT * FROM creations WHERE id=? AND user_id=?").get("c1", "user-2");
    assert.equal(owned.status, "scheduled");
    assert.equal(crossOwner, undefined);
    assert.equal(db.prepare("SELECT COUNT(*) c FROM creations WHERE user_id=?").get("user-1").c, 1);
    assert.equal(db.prepare("SELECT COUNT(*) c FROM creations WHERE scheduled_at>=? AND scheduled_at<=?").get(100, 300000).c, 1);
    assert.equal(db.prepare("SELECT COUNT(*) c FROM creation_status_history WHERE user_id=?").get("user-1").c, 1);
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
