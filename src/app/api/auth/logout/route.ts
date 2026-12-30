import { NextResponse } from "next/server";
import {
  deleteSession,
  getSessionToken,
  sessionCookieName,
  sessionCookieOptions,
} from "@/lib/auth";
import { isSafeSameOriginRequest } from "@/lib/request-security";

export async function POST(request: Request) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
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
