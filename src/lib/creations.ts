import { randomBytes } from "node:crypto";
import { getDatabase, type StoredCreation } from "./database";

export type CreationType = "reel" | "post" | "poster";

export type CreationInput = {
  type: CreationType;
  title: string;
  payload: Record<string, unknown>;
};

export function validateCreation(input: CreationInput) {
  if (!["reel", "post", "poster"].includes(input.type)) {
    return "Choose a valid creation type.";
  }
  if (!input.title.trim()) return "Enter a title.";
  if (input.title.trim().length > 160) return "Title must be 160 characters or fewer.";
  if (!input.payload || typeof input.payload !== "object") {
    return "Enter valid creation details.";
  }
  return null;
}

export function createCreation(userId: string, input: CreationInput) {
  const error = validateCreation(input);
  if (error) return { ok: false as const, error };

  const now = Date.now();
  const id = randomBytes(16).toString("hex");
  try {
    getDatabase().prepare(`
      INSERT INTO creations (id, user_id, type, title, payload, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'draft', ?, ?)
    `).run(id, userId, input.type, input.title.trim(), JSON.stringify(input.payload), now, now);
    return { ok: true as const, creation: getCreation(userId, id) };
  } catch {
    return { ok: false as const, error: "Unable to save the creation due to a database error." };
  }
}

export function listCreations(userId: string) {
  const rows = getDatabase().prepare(`
    SELECT id, user_id, type, title, payload, status, created_at, updated_at
    FROM creations
    WHERE user_id = ?
    ORDER BY updated_at DESC
  `).all(userId) as StoredCreation[];
  return rows.map(publicCreation);
}

export function getCreation(userId: string, id: string) {
  const row = getDatabase().prepare(`
    SELECT id, user_id, type, title, payload, status, created_at, updated_at
    FROM creations
    WHERE id = ? AND user_id = ?
  `).get(id, userId) as StoredCreation | undefined;
  return row ? publicCreation(row) : null;
}

export function updateCreation(userId: string, id: string, input: CreationInput) {
  const error = validateCreation(input);
  if (error) return { ok: false as const, error };

  try {
    const existing = getDatabase().prepare(`
      SELECT id, type FROM creations
      WHERE id = ? AND user_id = ?
    `).get(id, userId) as { id: string; type: CreationType } | undefined;
    if (!existing) return { ok: false as const, error: "Creation not found." };
    if (existing.type !== input.type) {
      return { ok: false as const, error: "A draft cannot change creation type." };
    }

    const result = getDatabase().prepare(`
      UPDATE creations
      SET title = ?, payload = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(input.title.trim(), JSON.stringify(input.payload), Date.now(), id, userId);
    if (result.changes === 0) return { ok: false as const, error: "Creation not found." };
    return { ok: true as const, creation: getCreation(userId, id) };
  } catch {
    return { ok: false as const, error: "Unable to update the creation due to a database error." };
  }
}

export function deleteCreation(userId: string, id: string) {
  const result = getDatabase().prepare(`
    DELETE FROM creations
    WHERE id = ? AND user_id = ?
  `).run(id, userId);
  return result.changes > 0;
}

export function publicCreation(row: StoredCreation) {
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(row.payload) as Record<string, unknown>;
  } catch {
    payload = {};
  }
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    payload,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
