import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isSafeSameOriginRequest } from "@/lib/request-security";
import { consumeApiRateLimit } from "@/lib/security-attempts";
import { savePosterDesign, type PosterDesignInput } from "@/lib/posters";

export async function POST(request: Request) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 65_536) {
    return NextResponse.json({ error: "Poster design details are too large." }, { status: 413 });
  }
  let limit: ReturnType<typeof consumeApiRateLimit>;
  try {
    limit = consumeApiRateLimit("poster-save", user.id, 30, 60 * 60 * 1000);
  } catch {
    return NextResponse.json({ error: "Unable to check poster save limits." }, { status: 500 });
  }
  if (!limit.allowed) {
    return NextResponse.json({ error: "Poster save limit reached. Try again later." }, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) },
    });
  }

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid poster design details." }, { status: 400 });
  }
  const body = parsePosterDesignInput(parsed);
  if (!body) return NextResponse.json({ error: "Invalid poster design details." }, { status: 400 });

  try {
    const result = savePosterDesign(user.id, body);
    if (!result.ok) {
      const status = result.error === "Poster draft not found." ? 404 : 400;
      return NextResponse.json({ error: result.error }, { status });
    }
    return NextResponse.json({ designId: result.designId, creation: result.creation }, {
      status: body.creationId ? 200 : 201,
    });
  } catch {
    return NextResponse.json({ error: "Unable to save the poster draft." }, { status: 500 });
  }
}

function parsePosterDesignInput(value: unknown): PosterDesignInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const fields = value as Record<string, unknown>;
  if (
    typeof fields.title !== "string" ||
    !isTemplate(fields.template) ||
    typeof fields.heading !== "string" ||
    typeof fields.description !== "string" ||
    typeof fields.callToAction !== "string" ||
    !isAlignment(fields.alignment) ||
    !isVerticalPosition(fields.verticalPosition) ||
    typeof fields.fontSize !== "number" ||
    typeof fields.textColor !== "string" ||
    typeof fields.backgroundColor !== "string" ||
    !(fields.sourceMediaId === null || typeof fields.sourceMediaId === "string") ||
    typeof fields.exportMediaId !== "string" ||
    !(fields.creationId === undefined || typeof fields.creationId === "string")
  ) {
    return null;
  }
  return {
    creationId: fields.creationId,
    title: fields.title,
    template: fields.template,
    heading: fields.heading,
    description: fields.description,
    callToAction: fields.callToAction,
    alignment: fields.alignment,
    verticalPosition: fields.verticalPosition,
    fontSize: fields.fontSize,
    textColor: fields.textColor,
    backgroundColor: fields.backgroundColor,
    sourceMediaId: fields.sourceMediaId,
    exportMediaId: fields.exportMediaId,
  };
}

function isTemplate(value: unknown): value is PosterDesignInput["template"] {
  return value === "square" || value === "portrait" || value === "story";
}

function isAlignment(value: unknown): value is PosterDesignInput["alignment"] {
  return value === "left" || value === "center" || value === "right";
}

function isVerticalPosition(value: unknown): value is PosterDesignInput["verticalPosition"] {
  return value === "top" || value === "center" || value === "bottom";
}
