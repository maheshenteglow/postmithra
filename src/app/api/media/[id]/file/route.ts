import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { StoredMediaAsset } from "@/lib/database";
import { getMediaAsset } from "@/lib/media";
import { readMediaFile } from "@/lib/media-storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  let asset: StoredMediaAsset | null;
  try {
    asset = getMediaAsset(user.id, id);
  } catch {
    return NextResponse.json({ error: "Unable to load image details." }, { status: 500 });
  }
  if (!asset) return NextResponse.json({ error: "Image not found." }, { status: 404 });

  let bytes: Buffer;
  try {
    bytes = await readMediaFile(user.id, asset.storage_name);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return NextResponse.json({ error: "Image file not found." }, { status: 404 });
    }
    return NextResponse.json({ error: "Unable to load the image." }, { status: 500 });
  }

  const safeName = asset.original_name.replace(/[^ -~]/g, "_").replace(/["\\;]/g, "_");
  const encodedName = encodeURIComponent(asset.original_name);
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": asset.mime_type,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `inline; filename="${safeName}"; filename*=UTF-8''${encodedName}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
