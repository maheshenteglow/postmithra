import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { StoredMediaAsset } from "@/lib/database";
import { deleteMediaAssetRecord, getMediaAsset } from "@/lib/media";
import { stageMediaFileDeletion } from "@/lib/media-storage";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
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

  let stagedFile: Awaited<ReturnType<typeof stageMediaFileDeletion>>;
  try {
    stagedFile = await stageMediaFileDeletion(user.id, asset.storage_name);
  } catch {
    return NextResponse.json({ error: "Unable to prepare the image for deletion." }, { status: 500 });
  }
  try {
    const deleted = deleteMediaAssetRecord(user.id, id);
    if (deleted === 0) {
      if (stagedFile) await stagedFile.restore();
      return NextResponse.json({ error: "Image not found." }, { status: 404 });
    }
  } catch {
    if (stagedFile) {
      try {
        await stagedFile.restore();
      } catch {
        console.error("Media delete rollback could not restore its staged file.");
      }
    }
    return NextResponse.json({ error: "Unable to delete image details." }, { status: 500 });
  }
  if (stagedFile) {
    try {
      await stagedFile.purge();
    } catch {
      return NextResponse.json(
        { error: "Image was detached from drafts, but storage cleanup could not be completed." },
        { status: 500 },
      );
    }
  }
  return NextResponse.json({ ok: true });
}
