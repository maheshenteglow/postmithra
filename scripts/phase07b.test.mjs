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
const storageModule = loadTypeScriptModule("../src/lib/media-storage.ts");
const mediaModule = loadTypeScriptModule("../src/lib/media.ts", { "./database": databaseModule });
const securityAttemptsModule = loadTypeScriptModule("../src/lib/security-attempts.ts", {
  "./database": databaseModule,
});
const creationsModule = loadTypeScriptModule("../src/lib/creations.ts", {
  "./database": databaseModule,
  "./media": mediaModule,
});
const postersModule = loadTypeScriptModule("../src/lib/posters.ts", {
  "./database": databaseModule,
  "./creations": creationsModule,
  "./media": mediaModule,
});

test("Phase 07B migration preserves existing records and enforces owner-scoped media relations", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase07b-db-"));
  const path = join(directory, "postmitra.sqlite");
  const originalPath = process.env.POSTMITRA_DB_PATH;
  try {
    const legacy = new Database(path);
    legacy.pragma("foreign_keys = ON");
    legacy.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        password_salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL
      );
      CREATE TABLE sessions (
        token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE TABLE security_attempts (
        action TEXT NOT NULL, key TEXT NOT NULL, failures INTEGER NOT NULL DEFAULT 0,
        window_start INTEGER NOT NULL, blocked_until INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL, PRIMARY KEY(action,key)
      );
      CREATE TABLE creations (
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('reel','post','poster')),
        title TEXT NOT NULL, payload TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','scheduled','archived')),
        scheduled_at INTEGER, timezone TEXT, channel TEXT, notes TEXT,
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE TABLE creation_status_history (
        id TEXT PRIMARY KEY, creation_id TEXT NOT NULL, user_id TEXT NOT NULL,
        previous_status TEXT, new_status TEXT NOT NULL, note TEXT, created_at INTEGER NOT NULL,
        FOREIGN KEY(creation_id) REFERENCES creations(id) ON DELETE CASCADE,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE TABLE ai_usage (
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL,
        operation TEXT NOT NULL, tone TEXT, length TEXT, variations INTEGER NOT NULL,
        success INTEGER NOT NULL, input_tokens INTEGER, output_tokens INTEGER, error_code TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO users VALUES ('user-a','A','a@example.test','s','h',1);
      INSERT INTO users VALUES ('user-b','B','b@example.test','s','h',1);
      INSERT INTO sessions VALUES ('session-a','user-a',9999999999999);
      INSERT INTO creations VALUES ('creation-a','user-a','post','Old draft','{}','draft',NULL,'UTC',NULL,NULL,1,1);
      INSERT INTO ai_usage VALUES ('usage-a','user-a','openai','gpt-6-luna','generate','Friendly','Short',1,1,10,5,NULL,1);
    `);
    legacy.close();

    process.env.POSTMITRA_DB_PATH = path;
    let db = databaseModule.getDatabase();
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM users").get().count, 2);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM sessions").get().count, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM creations WHERE id='creation-a'").get().count, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM ai_usage WHERE id='usage-a'").get().count, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM schema_migrations WHERE version=701").get().count, 1);

    const mediaA = "a".repeat(32);
    const mediaB = "b".repeat(32);
    db.prepare(`
      INSERT INTO media_assets (id,user_id,original_name,mime_type,size_bytes,storage_name,created_at)
      VALUES (?, 'user-a', 'a.png', 'image/png', 8, ?, 2)
    `).run(mediaA, `${mediaA}.png`);
    db.prepare(`
      INSERT INTO media_assets (id,user_id,original_name,mime_type,size_bytes,storage_name,created_at)
      VALUES (?, 'user-b', 'b.png', 'image/png', 8, ?, 2)
    `).run(mediaB, `${mediaB}.png`);
    db.prepare(`
      INSERT INTO creation_media (creation_id,media_id,user_id,created_at)
      VALUES ('creation-a', ?, 'user-a', 3)
    `).run(mediaA);

    assert.throws(() => db.prepare(`
      INSERT INTO creation_media (creation_id,media_id,user_id,created_at)
      VALUES ('creation-a', ?, 'user-a', 3)
    `).run(mediaB), /FOREIGN KEY constraint failed/);
    assert.deepEqual(db.pragma("foreign_key_check"), []);
    databaseModule.closeDatabase();

    db = databaseModule.getDatabase();
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM creation_media WHERE creation_id='creation-a'").get().count, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM schema_migrations WHERE version=701").get().count, 1);
    db.prepare("DELETE FROM media_assets WHERE id=? AND user_id='user-a'").run(mediaA);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM creation_media WHERE media_id=?").get(mediaA).count, 0);
    assert.deepEqual(db.pragma("foreign_key_check"), []);
  } finally {
    databaseModule.closeDatabase();
    if (originalPath === undefined) delete process.env.POSTMITRA_DB_PATH;
    else process.env.POSTMITRA_DB_PATH = originalPath;
    rmSync(directory, { recursive: true, force: true });
  }
});

test("API request rate limits persist across database reopen and remain owner scoped", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase07b-limits-"));
  const originalPath = process.env.POSTMITRA_DB_PATH;
  try {
    process.env.POSTMITRA_DB_PATH = join(directory, "postmithra.sqlite");
    const db = databaseModule.getDatabase();
    for (const [id, email] of [["user-a", "a@example.test"], ["user-b", "b@example.test"]]) {
      db.prepare(`
        INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
        VALUES (?, ?, ?, 's', 'h', ?)
      `).run(id, id, email, Date.now());
    }

    assert.equal(securityAttemptsModule.consumeApiRateLimit("ai", "user-a", 2, 60_000).allowed, true);
    assert.equal(securityAttemptsModule.consumeApiRateLimit("ai", "user-a", 2, 60_000).allowed, true);
    assert.equal(securityAttemptsModule.consumeApiRateLimit("ai", "user-a", 2, 60_000).allowed, false);
    assert.equal(securityAttemptsModule.consumeApiRateLimit("ai", "user-b", 2, 60_000).allowed, true);
    databaseModule.closeDatabase();

    assert.equal(securityAttemptsModule.consumeApiRateLimit("ai", "user-a", 2, 60_000).allowed, false);
    assert.deepEqual(databaseModule.getDatabase().pragma("foreign_key_check"), []);
  } finally {
    databaseModule.closeDatabase();
    if (originalPath === undefined) delete process.env.POSTMITRA_DB_PATH;
    else process.env.POSTMITRA_DB_PATH = originalPath;
    rmSync(directory, { recursive: true, force: true });
  }
});

test("media upload validation checks signatures, types, size, names, and storage collisions", async () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase07b-media-"));
  const originalRoot = process.env.POSTMITRA_MEDIA_DIR;
  process.env.POSTMITRA_MEDIA_DIR = directory;
  const ownerId = "c".repeat(32);
  const imageId = "d".repeat(32);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  try {
    assert.deepEqual(storageModule.detectImageType(png), { mimeType: "image/png", extension: "png" });
    assert.equal(storageModule.validateImageUpload({
      name: "..\\safe poster.png", declaredType: "image/png", bytes: png,
    }).originalName, "safe poster.png");
    assert.throws(() => storageModule.validateImageUpload({
      name: "script.png", declaredType: "image/png", bytes: Buffer.from("<script>"),
    }), storageModule.MediaValidationError);
    assert.throws(() => storageModule.validateImageUpload({
      name: "wrong.jpg", declaredType: "image/jpeg", bytes: png,
    }), storageModule.MediaValidationError);
    assert.throws(() => storageModule.validateImageUpload({
      name: "large.png",
      declaredType: "image/png",
      bytes: Buffer.alloc(storageModule.MAX_MEDIA_BYTES + 1, 0),
    }), /10 MB or smaller/);
    assert.throws(() => storageModule.mediaStoragePath(ownerId, `..\\${imageId}.png`), /Invalid media storage reference/);

    const storageName = `${imageId}.png`;
    await storageModule.writeMediaFile(ownerId, storageName, png);
    assert.deepEqual(await storageModule.readMediaFile(ownerId, storageName), png);
    await assert.rejects(storageModule.writeMediaFile(ownerId, storageName, png), { code: "EEXIST" });
    await storageModule.deleteMediaFile(ownerId, storageName);
    await storageModule.deleteMediaFile(ownerId, storageName);
    await assert.rejects(storageModule.readMediaFile(ownerId, storageName), { code: "ENOENT" });
  } finally {
    if (originalRoot === undefined) delete process.env.POSTMITRA_MEDIA_DIR;
    else process.env.POSTMITRA_MEDIA_DIR = originalRoot;
    rmSync(directory, { recursive: true, force: true });
  }
});

test("creation attachments and poster designs persist with owner checks", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase07b-workflow-"));
  const originalPath = process.env.POSTMITRA_DB_PATH;
  try {
    process.env.POSTMITRA_DB_PATH = join(directory, "postmithra.sqlite");
    const db = databaseModule.getDatabase();
    db.prepare(`
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES (?, ?, ?, 's', 'h', ?)
    `).run("owner-a", "Owner A", "owner-a@example.test", Date.now());
    db.prepare(`
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES (?, ?, ?, 's', 'h', ?)
    `).run("owner-b", "Owner B", "owner-b@example.test", Date.now());

    const sourceId = "e".repeat(32);
    const exportId = "f".repeat(32);
    const otherOwnerMediaId = "1".repeat(32);
    for (const [id, userId, name, mimeType] of [
      [sourceId, "owner-a", "source.webp", "image/webp"],
      [exportId, "owner-a", "poster.png", "image/png"],
      [otherOwnerMediaId, "owner-b", "private.png", "image/png"],
    ]) {
      db.prepare(`
        INSERT INTO media_assets (id,user_id,original_name,mime_type,size_bytes,storage_name,created_at)
        VALUES (?, ?, ?, ?, 8, ?, ?)
      `).run(id, userId, name, mimeType, `${id}.${mimeType === "image/webp" ? "webp" : "png"}`, Date.now());
    }

    const created = creationsModule.createCreation("owner-a", {
      type: "post",
      title: "AI draft",
      payload: { topic: "Edited generated content" },
      mediaIds: [sourceId],
    });
    assert.equal(created.ok, true);
    assert.deepEqual(created.creation.mediaIds, [sourceId]);
    assert.equal(creationsModule.getCreation("owner-b", created.creation.id), null);

    const rejected = creationsModule.createCreation("owner-a", {
      type: "post",
      title: "Cross-user attachment",
      payload: {},
      mediaIds: [otherOwnerMediaId],
    });
    assert.equal(rejected.ok, false);

    const preserved = creationsModule.updateCreation("owner-a", created.creation.id, {
      type: "post",
      title: "Edited draft",
      payload: { topic: "Reopened and edited" },
    });
    assert.equal(preserved.ok, true);
    assert.deepEqual(preserved.creation.mediaIds, [sourceId]);

    const savedPoster = postersModule.savePosterDesign("owner-a", {
      title: "Launch poster",
      template: "square",
      heading: "New collection",
      description: "A launch campaign",
      callToAction: "Shop now",
      alignment: "center",
      verticalPosition: "center",
      fontSize: 88,
      textColor: "#ffffff",
      backgroundColor: "#5b36c8",
      sourceMediaId: sourceId,
      exportMediaId: exportId,
    });
    assert.equal(savedPoster.ok, true);
    assert.deepEqual(savedPoster.creation.mediaIds, [sourceId, exportId]);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM poster_designs WHERE user_id='owner-a'").get().count, 1);
    assert.equal(mediaModule.deleteMediaAssetRecord("owner-a", sourceId), 1);
    const afterSourceDelete = creationsModule.getCreation("owner-a", savedPoster.creation.id);
    assert.equal(afterSourceDelete.payload.sourceMediaId, null);
    assert.deepEqual(afterSourceDelete.mediaIds, [exportId]);
    assert.equal(db.prepare("SELECT source_media_id FROM poster_designs WHERE id=?").get(savedPoster.designId).source_media_id, null);

    assert.equal(mediaModule.deleteMediaAssetRecord("owner-a", exportId), 1);
    const afterExportDelete = creationsModule.getCreation("owner-a", savedPoster.creation.id);
    assert.equal(afterExportDelete.payload.heading, "New collection");
    assert.equal(Object.hasOwn(afterExportDelete.payload, "exportMediaId"), false);
    assert.deepEqual(afterExportDelete.mediaIds, []);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM poster_designs WHERE id=?").get(savedPoster.designId).count, 0);
    assert.deepEqual(db.pragma("foreign_key_check"), []);
  } finally {
    databaseModule.closeDatabase();
    if (originalPath === undefined) delete process.env.POSTMITRA_DB_PATH;
    else process.env.POSTMITRA_DB_PATH = originalPath;
    rmSync(directory, { recursive: true, force: true });
  }
});
