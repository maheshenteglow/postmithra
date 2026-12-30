import { getDatabase, type StoredMediaAsset } from "./database";

export type PublicMediaAsset = {
  id: string;
  originalName: string;
  mimeType: StoredMediaAsset["mime_type"];
  sizeBytes: number;
  createdAt: number;
  url: string;
};

export function getMediaAsset(userId: string, id: string) {
  return getDatabase().prepare(`
    SELECT id, user_id, original_name, mime_type, size_bytes, storage_name, created_at
    FROM media_assets
    WHERE id = ? AND user_id = ?
  `).get(id, userId) as StoredMediaAsset | undefined ?? null;
}

export function listMediaAssets(
  userId: string,
  filters: { search?: string; mimeType?: string } = {},
) {
  const conditions = ["user_id = ?"];
  const values: string[] = [userId];

  if (filters.search?.trim()) {
    const search = filters.search.trim().slice(0, 100).replace(/[\\%_]/g, "\\$&");
    conditions.push("original_name LIKE ? ESCAPE '\\'");
    values.push(`%${search}%`);
  }
  if (filters.mimeType && ["image/jpeg", "image/png", "image/webp"].includes(filters.mimeType)) {
    conditions.push("mime_type = ?");
    values.push(filters.mimeType);
  }

  const rows = getDatabase().prepare(`
    SELECT id, original_name, mime_type, size_bytes, created_at
    FROM media_assets
    WHERE ${conditions.join(" AND ")}
    ORDER BY created_at DESC
    LIMIT 200
  `).all(...values) as Array<{
    id: string;
    original_name: string;
    mime_type: PublicMediaAsset["mimeType"];
    size_bytes: number;
    created_at: number;
  }>;

  return rows.map((row) => ({
    id: row.id,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
    url: `/api/media/${row.id}/file`,
  }));
}

export function validateOwnedMediaIds(userId: string, mediaIds: unknown) {
  if (mediaIds === undefined) return null;
  if (!Array.isArray(mediaIds) || mediaIds.length > 10) {
    return "Choose up to 10 valid images.";
  }
  const ids = mediaIds.filter((id: unknown): id is string => typeof id === "string");
  if (ids.length !== mediaIds.length || ids.some((id) => !/^[a-f0-9]{32}$/.test(id))) {
    return "Choose up to 10 valid images.";
  }
  if (ids.length === 0) return null;
  if (new Set(ids).size !== ids.length) return "Choose up to 10 valid images.";

  const placeholders = ids.map(() => "?").join(", ");
  const count = getDatabase().prepare(`
    SELECT COUNT(*) AS count
    FROM media_assets
    WHERE user_id = ? AND id IN (${placeholders})
  `).get(userId, ...ids) as { count: number };
  return count.count === ids.length ? null : "One or more selected images are unavailable.";
}

export function syncCreationMedia(userId: string, creationId: string, mediaIds: string[]) {
  const db = getDatabase();
  db.prepare("DELETE FROM creation_media WHERE creation_id = ? AND user_id = ?")
    .run(creationId, userId);
  const insert = db.prepare(`
    INSERT INTO creation_media (creation_id, media_id, user_id, created_at)
    VALUES (?, ?, ?, ?)
  `);
  for (const mediaId of mediaIds) {
    insert.run(creationId, mediaId, userId, Date.now());
  }
}

export function listCreationMediaIds(userId: string, creationId: string) {
  return getDatabase().prepare(`
    SELECT media_id
    FROM creation_media
    WHERE creation_id = ? AND user_id = ?
    ORDER BY created_at ASC
  `).all(creationId, userId).map((row) => (row as { media_id: string }).media_id);
}

export function deleteMediaAssetRecord(userId: string, mediaId: string) {
  const db = getDatabase();
  return db.transaction(() => {
    const designs = db.prepare(`
      SELECT poster_designs.id, poster_designs.creation_id, poster_designs.source_media_id,
        poster_designs.export_media_id, poster_designs.design_json, creations.payload
      FROM poster_designs
      JOIN creations ON creations.id = poster_designs.creation_id
        AND creations.user_id = poster_designs.user_id
      WHERE poster_designs.user_id = ?
        AND (poster_designs.source_media_id = ? OR poster_designs.export_media_id = ?)
    `).all(userId, mediaId, mediaId) as Array<{
      id: string;
      creation_id: string;
      source_media_id: string | null;
      export_media_id: string;
      design_json: string;
      payload: string;
    }>;
    const updateCreation = db.prepare(`
      UPDATE creations SET payload = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `);
    const updateDesign = db.prepare(`
      UPDATE poster_designs
      SET source_media_id = NULL, design_json = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `);

    for (const design of designs) {
      const payload = JSON.parse(design.payload) as Record<string, unknown>;
      const designPayload = JSON.parse(design.design_json) as Record<string, unknown>;
      if (design.source_media_id === mediaId) {
        if (payload.sourceMediaId === mediaId) payload.sourceMediaId = null;
        if (designPayload.sourceMediaId === mediaId) designPayload.sourceMediaId = null;
        updateDesign.run(JSON.stringify(designPayload), Date.now(), design.id, userId);
      }
      if (design.export_media_id === mediaId && payload.exportMediaId === mediaId) {
        delete payload.exportMediaId;
      }
      updateCreation.run(JSON.stringify(payload), Date.now(), design.creation_id, userId);
    }

    return db.prepare("DELETE FROM media_assets WHERE id = ? AND user_id = ?")
      .run(mediaId, userId).changes;
  })();
}
