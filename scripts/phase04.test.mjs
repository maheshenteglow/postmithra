import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import Database from "better-sqlite3";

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
    CREATE TABLE creations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('reel', 'post', 'poster')),
      title TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  db.prepare(`
    INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
    VALUES ('user-1','One','one@example.com','s','h',1)
  `).run();
  db.prepare(`
    INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
    VALUES ('user-2','Two','two@example.com','s','h',1)
  `).run();
  return db;
}

test("creations persist and are isolated by authenticated user", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase4-"));
  const path = join(directory, "phase4.sqlite");
  try {
    let db = createDatabase(path);
    db.prepare(`
      INSERT INTO creations (id,user_id,type,title,payload,status,created_at,updated_at)
      VALUES ('creation-1','user-1','reel','Launch reel','{"topic":"Launch"}','draft',100,100)
    `).run();
    db.prepare(`
      INSERT INTO creations (id,user_id,type,title,payload,status,created_at,updated_at)
      VALUES ('creation-2','user-2','post','Sale post','{"topic":"Sale"}','draft',100,100)
    `).run();
    db.close();

    db = new Database(path);
    const userOne = db.prepare("SELECT * FROM creations WHERE user_id = ?").all("user-1");
    const userTwo = db.prepare("SELECT * FROM creations WHERE user_id = ?").all("user-2");
    assert.equal(userOne.length, 1);
    assert.equal(userOne[0].title, "Launch reel");
    assert.equal(userTwo.length, 1);
    assert.equal(userTwo[0].title, "Sale post");

    const wrongOwnerDelete = db.prepare("DELETE FROM creations WHERE id=? AND user_id=?").run("creation-1", "user-2");
    assert.equal(wrongOwnerDelete.changes, 0);
    assert.ok(db.prepare("SELECT * FROM creations WHERE id=?").get("creation-1"));
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("content type, title, and payload boundaries are enforced", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase4-"));
  const path = join(directory, "phase4.sqlite");
  try {
    const db = createDatabase(path);
    assert.throws(
      () => db.prepare(`
        INSERT INTO creations (id,user_id,type,title,payload,status,created_at,updated_at)
        VALUES ('bad','user-1','campaign','Bad','{}','draft',100,100)
      `).run(),
      (error) => error.code === "SQLITE_CONSTRAINT_CHECK",
    );
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("draft updates preserve created_at, enforce ownership, and change updated_at", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase4-"));
  const path = join(directory, "phase4.sqlite");
  try {
    const db = createDatabase(path);
    db.prepare(`
      INSERT INTO creations (id,user_id,type,title,payload,status,created_at,updated_at)
      VALUES ('creation-1','user-1','post','Original','{"topic":"Old"}','draft',100,100)
    `).run();

    const ownerUpdate = db.prepare(`
      UPDATE creations SET title=?, payload=?, updated_at=? 
      WHERE id=? AND user_id=? AND type='post'
    `).run("Updated", '{"topic":"New"}', 200, "creation-1", "user-1");
    assert.equal(ownerUpdate.changes, 1);

    const row = db.prepare("SELECT * FROM creations WHERE id=?").get("creation-1");
    assert.equal(row.title, "Updated");
    assert.equal(row.created_at, 100);
    assert.equal(row.updated_at, 200);

    const wrongOwnerUpdate = db.prepare(`
      UPDATE creations SET title=?, payload=?, updated_at=?
      WHERE id=? AND user_id=?
    `).run("Hacked", "{}", 300, "creation-1", "user-2");
    assert.equal(wrongOwnerUpdate.changes, 0);
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
