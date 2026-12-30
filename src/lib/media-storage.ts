import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

export const MAX_MEDIA_BYTES = 10 * 1024 * 1024;

export type SupportedImage = {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
};

export class MediaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaValidationError";
  }
}

export function detectImageType(bytes: Uint8Array): SupportedImage | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mimeType: "image/png", extension: "png" };
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }
  return null;
}

export function validateImageUpload(input: {
  name: string;
  declaredType: string;
  bytes: Uint8Array;
}) {
  if (!input.bytes.length) throw new MediaValidationError("The selected image is empty.");
  if (input.bytes.length > MAX_MEDIA_BYTES) {
    throw new MediaValidationError("Images must be 10 MB or smaller.");
  }

  const detected = detectImageType(input.bytes);
  if (!detected) {
    throw new MediaValidationError("Choose a valid JPG, PNG, or WebP image.");
  }
  if (input.declaredType && input.declaredType !== detected.mimeType) {
    throw new MediaValidationError("The image content does not match its file type.");
  }

  const originalName = sanitizeOriginalName(input.name);
  const extension = originalName.split(".").pop()?.toLowerCase();
  const allowedExtensions: Record<SupportedImage["mimeType"], string[]> = {
    "image/jpeg": ["jpg", "jpeg"],
    "image/png": ["png"],
    "image/webp": ["webp"],
  };
  if (!extension || !allowedExtensions[detected.mimeType].includes(extension)) {
    throw new MediaValidationError("Use a file extension that matches the image format.");
  }

  return {
    originalName,
    ...detected,
    sizeBytes: input.bytes.length,
  };
}

export function sanitizeOriginalName(name: string) {
  const leafName = name.replace(/\\/g, "/").split("/").pop() || "";
  const sanitized = leafName
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"|?*]/g, "_")
    .trim()
    .slice(0, 160);
  return sanitized && sanitized !== "." && sanitized !== ".." ? sanitized : "image";
}

export function mediaStoragePath(ownerId: string, storageName: string) {
  if (!/^[a-f0-9]{32}$/.test(ownerId) || !/^[a-f0-9]{32}\.(jpg|png|webp)$/.test(storageName)) {
    throw new Error("Invalid media storage reference.");
  }
  return join(mediaStorageRoot(), ownerId, storageName);
}

function mediaStorageRoot() {
  const configured = process.env.POSTMITRA_MEDIA_DIR?.trim();
  return configured
    ? resolve(configured)
    : resolve(process.cwd(), "data", "media");
}

export async function writeMediaFile(ownerId: string, storageName: string, bytes: Uint8Array) {
  const path = mediaStoragePath(ownerId, storageName);
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, bytes, { flag: "wx", mode: 0o600 });
}

export async function readMediaFile(ownerId: string, storageName: string) {
  return readFile(mediaStoragePath(ownerId, storageName));
}

export async function deleteMediaFile(ownerId: string, storageName: string) {
  try {
    await unlink(mediaStoragePath(ownerId, storageName));
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return;
    throw error;
  }
}

export async function stageMediaFileDeletion(ownerId: string, storageName: string) {
  const originalPath = mediaStoragePath(ownerId, storageName);
  const stagedPath = `${originalPath}.pending-${randomBytes(16).toString("hex")}`;
  try {
    await rename(originalPath, stagedPath);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
  return {
    async restore() {
      await rename(stagedPath, originalPath);
    },
    async purge() {
      await unlink(stagedPath);
    },
  };
}
