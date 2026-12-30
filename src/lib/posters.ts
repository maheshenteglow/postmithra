import { randomBytes } from "node:crypto";
import { getDatabase } from "./database";
import { getCreation } from "./creations";
import { getMediaAsset, validateOwnedMediaIds } from "./media";

export type PosterDesignInput = {
  creationId?: string;
  title: string;
  template: "square" | "portrait" | "story";
  heading: string;
  description: string;
  callToAction: string;
  alignment: "left" | "center" | "right";
  verticalPosition: "top" | "center" | "bottom";
  fontSize: number;
  textColor: string;
  backgroundColor: string;
  sourceMediaId: string | null;
  exportMediaId: string;
};

export function savePosterDesign(userId: string, input: PosterDesignInput) {
  const validationError = validatePosterInput(userId, input);
  if (validationError) return { ok: false as const, error: validationError };

  const db = getDatabase();
  const creationId = input.creationId || randomBytes(16).toString("hex");
  const existingCreation = input.creationId
    ? db.prepare("SELECT id, type FROM creations WHERE id = ? AND user_id = ?").get(input.creationId, userId) as
        { id: string; type: string } | undefined
    : undefined;
  if (input.creationId && !existingCreation) {
    return { ok: false as const, error: "Poster draft not found." };
  }
  if (existingCreation && existingCreation.type !== "poster") {
    return { ok: false as const, error: "Only poster drafts can be updated by the designer." };
  }

  const now = Date.now();
  const designId = randomBytes(16).toString("hex");
  const payload = {
    posterType: "Designed poster",
    template: input.template,
    heading: input.heading.trim(),
    supportingText: input.description.trim(),
    callToAction: input.callToAction.trim(),
    alignment: input.alignment,
    verticalPosition: input.verticalPosition,
    fontSize: input.fontSize,
    textColor: input.textColor,
    backgroundColor: input.backgroundColor,
    sourceMediaId: input.sourceMediaId,
    exportMediaId: input.exportMediaId,
  };
  const title = input.title.trim() || payload.heading || "Untitled poster";
  const saved = db.transaction(() => {
    if (existingCreation) {
      db.prepare(`
        UPDATE creations
        SET title = ?, payload = ?, updated_at = ?
        WHERE id = ? AND user_id = ? AND type = 'poster'
      `).run(title, JSON.stringify(payload), now, creationId, userId);
      db.prepare("DELETE FROM creation_media WHERE creation_id = ? AND user_id = ?")
        .run(creationId, userId);
    } else {
      db.prepare(`
        INSERT INTO creations
          (id, user_id, type, title, payload, status, scheduled_at, timezone, channel, notes, created_at, updated_at)
        VALUES (?, ?, 'poster', ?, ?, 'draft', NULL, NULL, NULL, NULL, ?, ?)
      `).run(creationId, userId, title, JSON.stringify(payload), now, now);
    }

    const insertMedia = db.prepare(`
      INSERT INTO creation_media (creation_id, media_id, user_id, created_at)
      VALUES (?, ?, ?, ?)
    `);
    for (const mediaId of [input.sourceMediaId, input.exportMediaId]) {
      if (mediaId) insertMedia.run(creationId, mediaId, userId, now);
    }

    const existingDesign = db.prepare(
      "SELECT id, created_at FROM poster_designs WHERE creation_id = ? AND user_id = ?",
    ).get(creationId, userId) as { id: string; created_at: number } | undefined;
    if (existingDesign) {
      db.prepare(`
        UPDATE poster_designs
        SET source_media_id = ?, export_media_id = ?, design_json = ?, updated_at = ?
        WHERE id = ? AND user_id = ?
      `).run(input.sourceMediaId, input.exportMediaId, JSON.stringify(payload), now, existingDesign.id, userId);
      return existingDesign.id;
    }
    db.prepare(`
      INSERT INTO poster_designs
        (id, user_id, creation_id, source_media_id, export_media_id, design_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(designId, userId, creationId, input.sourceMediaId, input.exportMediaId, JSON.stringify(payload), now, now);
    return designId;
  })();

  return { ok: true as const, designId: saved, creation: getCreation(userId, creationId) };
}

function validatePosterInput(userId: string, input: PosterDesignInput) {
  if (input.title.trim().length > 160 || input.heading.trim().length > 160) {
    return "Poster title and heading must be 160 characters or fewer.";
  }
  if (input.description.length > 500 || input.callToAction.length > 100) {
    return "Poster description or call to action is too long.";
  }
  if (!["square", "portrait", "story"].includes(input.template)) return "Choose a supported poster format.";
  if (!["left", "center", "right"].includes(input.alignment)) return "Choose a supported text alignment.";
  if (!["top", "center", "bottom"].includes(input.verticalPosition)) return "Choose a supported text position.";
  if (!Number.isInteger(input.fontSize) || input.fontSize < 28 || input.fontSize > 144) {
    return "Choose a font size between 28 and 144.";
  }
  if (!/^#[0-9a-f]{6}$/i.test(input.textColor) || !/^#[0-9a-f]{6}$/i.test(input.backgroundColor)) {
    return "Choose valid poster colors.";
  }
  if (input.creationId !== undefined && !/^[a-f0-9]{32}$/.test(input.creationId)) return "Choose a valid poster draft.";
  if (!/^[a-f0-9]{32}$/.test(input.exportMediaId)) return "Export the poster before saving.";
  if (input.sourceMediaId !== null && !/^[a-f0-9]{32}$/.test(input.sourceMediaId)) {
    return "Choose a valid source image.";
  }
  const mediaError = validateOwnedMediaIds(
    userId,
    input.sourceMediaId ? [input.sourceMediaId, input.exportMediaId] : [input.exportMediaId],
  );
  if (mediaError) return mediaError;
  const exported = getMediaAsset(userId, input.exportMediaId);
  if (!exported || !["image/png", "image/jpeg"].includes(exported.mime_type)) {
    return "The exported poster must be a PNG or JPEG image.";
  }
  return null;
}
