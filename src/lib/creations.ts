import { randomBytes } from "node:crypto";
import { getDatabase, type StoredCreation } from "./database";
import { listCreationMediaIds, syncCreationMedia, validateOwnedMediaIds } from "./media";

export type CreationType = "reel" | "post" | "poster";

export type CreationInput = {
  type: CreationType;
  title: string;
  payload: Record<string, unknown>;
  status?: "draft" | "scheduled" | "archived";
  scheduledAt?: number | null;
  timezone?: string | null;
  channel?: string | null;
  notes?: string | null;
  mediaIds?: string[];
};

export type CreationFilters = {
  type?: string;
  status?: string;
  search?: string;
  from?: number;
  to?: number;
  sort?: "updated" | "created" | "scheduled";
  page?: number;
  limit?: number;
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
  if (input.status && !["draft", "scheduled", "archived"].includes(input.status)) {
    return "Choose a valid creation status.";
  }
  if (input.status === "scheduled" && (!input.scheduledAt || input.scheduledAt <= 0)) {
    return "Choose a valid scheduled date and time.";
  }
  if (input.timezone && input.timezone.length > 100) {
    return "Time zone must be 100 characters or fewer.";
  }
  if (input.channel && input.channel.length > 80) {
    return "Channel label must be 80 characters or fewer.";
  }
  if (input.notes && input.notes.length > 2000) {
    return "Notes must be 2000 characters or fewer.";
  }
  return null;
}

export function createCreation(userId: string, input: CreationInput) {
  const error = validateCreation(input) || validateOwnedMediaIds(userId, input.mediaIds);
  if (error) return { ok: false as const, error };

  const now = Date.now();
  const id = randomBytes(16).toString("hex");
  const status = input.status || "draft";
  try {
    const db = getDatabase();
    db.transaction(() => {
      db.prepare(`
        INSERT INTO creations
          (id, user_id, type, title, payload, status, scheduled_at, timezone, channel, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        userId,
        input.type,
        input.title.trim(),
        JSON.stringify(input.payload),
        status,
        status === "scheduled" ? input.scheduledAt || null : null,
        input.timezone?.trim() || null,
        input.channel?.trim() || null,
        input.notes?.trim() || null,
        now,
        now,
      );
      if (input.mediaIds?.length) syncCreationMedia(userId, id, input.mediaIds);
    })();
    return { ok: true as const, creation: getCreation(userId, id) };
  } catch {
    return { ok: false as const, error: "Unable to save the creation due to a database error." };
  }
}

export function listCreations(userId: string, filters: CreationFilters = {}) {
  const conditions = ["user_id = ?"];
  const params: Array<string | number> = [userId];

  if (filters.type && ["reel", "post", "poster"].includes(filters.type)) {
    conditions.push("type = ?");
    params.push(filters.type);
  }
  if (filters.status && ["draft", "scheduled", "archived"].includes(filters.status)) {
    conditions.push("status = ?");
    params.push(filters.status);
  }
  if (filters.search?.trim()) {
    conditions.push("title LIKE ?");
    params.push(`%${filters.search.trim().slice(0, 120)}%`);
  }
  if (Number.isFinite(filters.from)) {
    conditions.push("created_at >= ?");
    params.push(filters.from as number);
  }
  if (Number.isFinite(filters.to)) {
    conditions.push("created_at <= ?");
    params.push(filters.to as number);
  }

  const orderBy =
    filters.sort === "created"
      ? "created_at DESC"
      : filters.sort === "scheduled"
        ? "CASE WHEN scheduled_at IS NULL THEN 1 ELSE 0 END, scheduled_at ASC"
        : "updated_at DESC";
  const limit = Math.min(Math.max(filters.limit || 100, 1), 200);
  const page = Math.max(filters.page || 1, 1);
  const offset = (page - 1) * limit;

  const rows = getDatabase().prepare(`
    SELECT id, user_id, type, title, payload, status, scheduled_at, timezone, channel, notes, created_at, updated_at
    FROM creations
    WHERE ${conditions.join(" AND ")}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset) as StoredCreation[];

  const countRow = getDatabase().prepare(`
    SELECT COUNT(*) AS count
    FROM creations
    WHERE ${conditions.join(" AND ")}
  `).get(...params) as { count: number };

  return {
    creations: rows.map(publicCreation),
    total: countRow.count,
    page,
    limit,
  };
}

export function getCreation(userId: string, id: string) {
  const row = getDatabase().prepare(`
    SELECT id, user_id, type, title, payload, status, scheduled_at, timezone, channel, notes, created_at, updated_at
    FROM creations
    WHERE id = ? AND user_id = ?
  `).get(id, userId) as StoredCreation | undefined;
  return row ? publicCreation(row) : null;
}

export function updateCreation(userId: string, id: string, input: CreationInput) {
  const error = validateCreation(input) || validateOwnedMediaIds(userId, input.mediaIds);
  if (error) return { ok: false as const, error };

  try {
    const db = getDatabase();
    const update = db.transaction(() => {
      const existing = db.prepare(`
        SELECT id, type, status, scheduled_at, timezone, channel, notes FROM creations
        WHERE id = ? AND user_id = ?
      `).get(id, userId) as {
        id: string;
        type: CreationType;
        status: "draft" | "scheduled" | "archived";
        scheduled_at: number | null;
        timezone: string | null;
        channel: string | null;
        notes: string | null;
      } | undefined;
      if (!existing) return { ok: false as const, error: "Creation not found." };
      if (existing.type !== input.type) {
        return { ok: false as const, error: "A draft cannot change creation type." };
      }

      const status = input.status || existing.status;
      const scheduledAt = status === "scheduled"
        ? input.scheduledAt ?? existing.scheduled_at
        : null;
      if (status === "scheduled" && (!scheduledAt || scheduledAt <= 0)) {
        return { ok: false as const, error: "Choose a valid scheduled date and time." };
      }

      const result = db.prepare(`
        UPDATE creations
        SET title = ?, payload = ?, status = ?, scheduled_at = ?, timezone = ?, channel = ?, notes = ?, updated_at = ?
        WHERE id = ? AND user_id = ?
      `).run(
        input.title.trim(),
        JSON.stringify(input.payload),
        status,
        scheduledAt,
        input.timezone !== undefined ? input.timezone?.trim() || null : existing.timezone,
        input.channel !== undefined ? input.channel?.trim() || null : existing.channel,
        input.notes !== undefined ? input.notes?.trim() || null : existing.notes,
        Date.now(),
        id,
        userId,
      );
      if (result.changes === 0) return { ok: false as const, error: "Creation not found." };
      if (input.mediaIds !== undefined) syncCreationMedia(userId, id, input.mediaIds);
      if (existing.status !== status) {
        db.prepare(`
          INSERT INTO creation_status_history
            (id, creation_id, user_id, previous_status, new_status, note, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(randomBytes(16).toString("hex"), id, userId, existing.status, status, null, Date.now());
      }
      return { ok: true as const };
    });
    const result = update();
    if (!result.ok) return result;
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
    scheduledAt: row.scheduled_at,
    timezone: row.timezone,
    channel: row.channel,
    notes: row.notes,
    mediaIds: listCreationMediaIds(row.user_id, row.id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listCalendarCreations(userId: string, from: number, to: number) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return null;
  const rows = getDatabase().prepare(`
    SELECT id, user_id, type, title, payload, status, scheduled_at, timezone, channel, notes, created_at, updated_at
    FROM creations
    WHERE user_id = ? AND status = 'scheduled'
      AND scheduled_at >= ? AND scheduled_at <= ?
    ORDER BY scheduled_at ASC
  `).all(userId, from, to) as StoredCreation[];
  return rows.map(publicCreation);
}

export function listCreationHistory(userId: string, id: string) {
  const owned = getCreation(userId, id);
  if (!owned) return null;
  return getDatabase().prepare(`
    SELECT id, previous_status, new_status, note, created_at
    FROM creation_status_history
    WHERE creation_id = ? AND user_id = ?
    ORDER BY created_at DESC
  `).all(id, userId) as Array<{
    id: string;
    previous_status: string | null;
    new_status: string;
    note: string | null;
    created_at: number;
  }>;
}

export function getCreationMetrics(userId: string) {
  const total = getDatabase().prepare(
    "SELECT COUNT(*) AS count FROM creations WHERE user_id = ?",
  ).get(userId) as { count: number };
  const statuses = getDatabase().prepare(`
    SELECT status, COUNT(*) AS count
    FROM creations
    WHERE user_id = ?
    GROUP BY status
  `).all(userId) as Array<{ status: "draft" | "scheduled" | "archived"; count: number }>;
  const statusCounts = { draft: 0, scheduled: 0, archived: 0 };
  for (const row of statuses) statusCounts[row.status] = row.count;
  const nextWeek = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const upcoming = getDatabase().prepare(`
    SELECT COUNT(*) AS count
    FROM creations
    WHERE user_id = ? AND status = 'scheduled'
      AND scheduled_at >= ? AND scheduled_at <= ?
  `).get(userId, Date.now(), nextWeek) as { count: number };
  return {
    total: total.count,
    drafts: statusCounts.draft,
    scheduled: statusCounts.scheduled,
    archived: statusCounts.archived,
    upcoming: upcoming.count,
  };
}
