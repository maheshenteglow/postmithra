import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { listMediaAssets } from "@/lib/media";
import {
  deleteMediaFile,
  MAX_MEDIA_BYTES,
  MediaValidationError,
  validateImageUpload,
  writeMediaFile,
} from "@/lib/media-storage";
import { consumeApiRateLimit } from "@/lib/security-attempts";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const params = new URL(request.url).searchParams;
  try {
    return NextResponse.json({
      assets: listMediaAssets(user.id, {
        search: params.get("search") || undefined,
        mimeType: params.get("type") || undefined,
      }),
    }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Unable to load your images." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_MEDIA_BYTES + 65_536) {
    return NextResponse.json({ error: "Images must be 10 MB or smaller." }, { status: 413 });
  }
  let rateLimit: ReturnType<typeof consumeApiRateLimit>;
  try {
    rateLimit = consumeApiRateLimit("media-upload", user.id, 30, 60 * 60 * 1000);
  } catch {
    return NextResponse.json({ error: "Unable to check upload limits." }, { status: 500 });
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Upload limit reached. Try again later." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rateLimit.retryAfterMs / 1000)) } },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  }

  const files = formData.getAll("file");
  if (files.length !== 1 || !(files[0] instanceof File)) {
    return NextResponse.json({ error: "Choose one image file to upload." }, { status: 400 });
  }
  const file = files[0];
  if (file.size > MAX_MEDIA_BYTES) {
    return NextResponse.json({ error: "Images must be 10 MB or smaller." }, { status: 413 });
  }

  let bytes: Buffer;
  try {
    bytes = Buffer.from(await file.arrayBuffer());
  } catch {
    return NextResponse.json({ error: "Unable to read the selected image." }, { status: 400 });
  }

  let details: ReturnType<typeof validateImageUpload>;
  try {
    details = validateImageUpload({ name: file.name, declaredType: file.type, bytes });
  } catch (error) {
    if (error instanceof MediaValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to validate the selected image." }, { status: 400 });
  }

  const id = randomBytes(16).toString("hex");
  const storageName = `${id}.${details.extension}`;
  try {
    await writeMediaFile(user.id, storageName, bytes);
  } catch {
    return NextResponse.json({ error: "Unable to store the uploaded image." }, { status: 500 });
  }

  try {
    getDatabase().prepare(`
      INSERT INTO media_assets
        (id, user_id, original_name, mime_type, size_bytes, storage_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, user.id, details.originalName, details.mimeType, details.sizeBytes, storageName, Date.now());
  } catch {
    try {
      await deleteMediaFile(user.id, storageName);
    } catch {
      console.error("Media upload rollback could not remove its unreferenced file.");
    }
    return NextResponse.json({ error: "Unable to save image details." }, { status: 500 });
  }

  return NextResponse.json({
    asset: {
      id,
      originalName: details.originalName,
      mimeType: details.mimeType,
      sizeBytes: details.sizeBytes,
      createdAt: Date.now(),
      url: `/api/media/${id}/file`,
    },
  }, { status: 201 });
}
