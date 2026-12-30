import { NextResponse } from "next/server";
import {
  authenticate,
  createSession,
  sessionCookieName,
  sessionCookieOptions,
} from "@/lib/auth";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const result = authenticate(
    typeof body.email === "string" ? body.email : "",
    typeof body.password === "string" ? body.password : "",
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 401 });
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
