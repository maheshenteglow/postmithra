import { NextResponse } from "next/server";
import {
  createAccount,
  createSession,
  sessionCookieName,
  sessionCookieOptions,
} from "@/lib/auth";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function POST(request: Request) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  let body: { name?: string; email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const result = createAccount(
    typeof body.name === "string" ? body.name : "",
    typeof body.email === "string" ? body.email : "",
    typeof body.password === "string" ? body.password : "",
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  let token: string;
  try {
    token = createSession(result.user.id);
  } catch {
    return NextResponse.json({ error: "Unable to start the account session." }, { status: 500 });
  }
  const response = NextResponse.json({ user: result.user });
  response.cookies.set(sessionCookieName(), token, sessionCookieOptions());
  return response;
}
