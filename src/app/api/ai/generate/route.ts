import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { aiProviderConfig, AIProviderError, generateAIContent, type AIResult } from "@/lib/ai-provider";
import { getDatabase } from "@/lib/database";
import { isSafeSameOriginRequest } from "@/lib/request-security";
import { consumeApiRateLimit } from "@/lib/security-attempts";

type GenerateBody = {
  prompt?: string;
  platform?: string;
  tone?: string;
  length?: string;
  variations?: number;
};

export async function POST(request: Request) {
  if (!isSafeSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const body = rawBody as GenerateBody;

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return NextResponse.json({ error: "Enter a prompt." }, { status: 400 });
  if (prompt.length > 4000) return NextResponse.json({ error: "Prompt must be 4000 characters or fewer." }, { status: 400 });

  const platforms = ["General", "Instagram", "Facebook", "LinkedIn"] as const;
  const tones = ["Professional", "Friendly", "Promotional", "Informative", "Engaging", "Creative"] as const;
  const lengths = ["Short", "Medium", "Long"] as const;
  const platform = body.platform === undefined
    ? "General"
    : isChoice(body.platform, platforms) ? body.platform : null;
  const tone = body.tone === undefined
    ? "Friendly"
    : isChoice(body.tone, tones) ? body.tone : null;
  const length = body.length === undefined
    ? "Medium"
    : isChoice(body.length, lengths) ? body.length : null;
  if (!platform) return NextResponse.json({ error: "Choose a supported social platform." }, { status: 400 });
  if (!tone) return NextResponse.json({ error: "Choose a supported content tone." }, { status: 400 });
  if (!length) return NextResponse.json({ error: "Choose a supported content length." }, { status: 400 });

  const variations = body.variations === undefined ? 3 : body.variations;
  if (typeof variations !== "number" || !Number.isInteger(variations) || variations < 1 || variations > 5) {
    return NextResponse.json({ error: "Request between 1 and 5 variations." }, { status: 400 });
  }
  const config = aiProviderConfig();

  let rateLimit: ReturnType<typeof consumeApiRateLimit>;
  try {
    rateLimit = consumeApiRateLimit("ai-generate", user.id, 10, 60_000);
  } catch {
    return NextResponse.json({ error: "Unable to check AI request limits." }, { status: 500 });
  }

  if (!rateLimit.allowed) {
    try {
      recordAIUsage(user.id, config.provider, config.model, tone, length, variations, false, null, null, "AI_RATE_LIMIT");
    } catch {
      return NextResponse.json({ error: "Unable to record the rate-limited AI request." }, { status: 500 });
    }
    return NextResponse.json(
      { error: "Too many AI requests. Wait briefly before trying again.", code: "AI_RATE_LIMIT" },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rateLimit.retryAfterMs / 1000)) } },
    );
  }

  let result: AIResult;
  try {
    result = await generateAIContent({ prompt, platform, tone, length, variations });
  } catch (error) {
    const providerError = error instanceof AIProviderError
      ? error
      : new AIProviderError("AI_PROVIDER_ERROR", "AI generation failed.");
    try {
      recordAIUsage(
        user.id,
        config.provider,
        config.model,
        tone,
        length,
        variations,
        false,
        null,
        null,
        providerError.code,
      );
    } catch {
      return NextResponse.json({ error: "AI generation failed and usage could not be recorded." }, { status: 500 });
    }
    const status = providerError.code === "AI_PROVIDER_NOT_CONFIGURED" ? 503
      : providerError.code === "AI_PROVIDER_QUOTA" ? 402
        : providerError.code === "AI_PROVIDER_RATE_LIMIT" ? 429
          : providerError.code === "AI_PROVIDER_TIMEOUT" ? 504
            : 502;
    return NextResponse.json({ error: providerError.message, code: providerError.code }, { status });
  }

  try {
    recordAIUsage(
      user.id,
      result.provider,
      result.model,
      tone,
      length,
      result.variations.length,
      true,
      result.inputTokens,
      result.outputTokens,
      null,
    );
  } catch {
    return NextResponse.json(
      { error: "Generated content could not be recorded in AI usage. Please try again." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ...result, providerConfigured: true });
}

function isChoice<T extends readonly string[]>(value: string, choices: T): value is T[number] {
  return choices.some((choice) => choice === value);
}

function recordAIUsage(
  userId: string,
  provider: string,
  model: string,
  tone: string,
  length: string,
  variations: number,
  success: boolean,
  inputTokens: number | null,
  outputTokens: number | null,
  errorCode: string | null,
) {
  getDatabase().prepare(`
    INSERT INTO ai_usage
      (id, user_id, provider, model, operation, tone, length, variations, success, input_tokens, output_tokens, error_code, created_at)
    VALUES (?, ?, ?, ?, 'generate', ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    randomBytes(16).toString("hex"),
    userId,
    provider,
    model,
    tone,
    length,
    variations,
    success ? 1 : 0,
    inputTokens,
    outputTokens,
    errorCode,
    Date.now(),
  );
}
