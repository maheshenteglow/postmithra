import { NextResponse } from "next/server";
import {
  deleteSession,
  getSessionToken,
  sessionCookieName,
  sessionCookieOptions,
} from "@/lib/auth";

export async function POST() {
  const token = await getSessionToken();
  try {
    deleteSession(token);
  } catch {
    return NextResponse.json({ error: "Unable to end the session." }, { status: 500 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookieName(), "", {
    ...sessionCookieOptions(),
    maxAge: 0,
  });
  return response;
}
