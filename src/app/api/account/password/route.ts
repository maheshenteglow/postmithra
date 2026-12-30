import { NextResponse } from "next/server";
import { changeAccountPassword, getCurrentUser } from "@/lib/auth";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function PUT(request: Request) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: { currentPassword?: string; newPassword?: string; confirmation?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (
    typeof body.currentPassword !== "string" ||
    typeof body.newPassword !== "string" ||
    typeof body.confirmation !== "string"
  ) {
    return NextResponse.json({ error: "Complete all password fields." }, { status: 400 });
  }

  const result = changeAccountPassword(
    user.id,
    body.currentPassword,
    body.newPassword,
    body.confirmation,
  );
  if (!result.ok) {
    const status = result.error === "Account not found." ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({ ok: true });
}
