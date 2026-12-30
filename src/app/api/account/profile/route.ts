import { NextResponse } from "next/server";
import { getCurrentUser, getAccountUser, updateAccountName } from "@/lib/auth";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const account = getAccountUser(user.id);
  if (!account) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  return NextResponse.json({ user: account });
}

export async function PUT(request: Request) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: { name?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (typeof body.name !== "string") {
    return NextResponse.json({ error: "Enter a valid name." }, { status: 400 });
  }

  const result = updateAccountName(user.id, body.name);
  if (!result.ok) {
    const status = result.error === "Account not found." ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({ user: result.user });
}
