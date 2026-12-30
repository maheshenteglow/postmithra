import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { aiProviderConfig, AIProviderError, generateAIContent } from "@/lib/ai-provider";
import { getDatabase } from "@/lib/database";
import { isSafeSameOriginRequest } from "@/lib/request-security";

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

  let body: GenerateBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return NextResponse.json({ error: "Enter a prompt." }, { status: 400 });
  if (prompt.length > 4000) return NextResponse.json({ error: "Prompt must be 4000 characters or fewer." }, { status: 400 });

  const platform = ["General", "Instagram", "Facebook", "LinkedIn"].includes(body.platform || "")
    ? body.platform as "General" | "Instagram" | "Facebook" | "LinkedIn"
    : "General";
  const tone = ["Professional", "Friendly", "Promotional", "Informative", "Engaging", "Creative"].includes(body.tone || "")
    ? body.tone as "Professional" | "Friendly" | "Promotional" | "Informative" | "Engaging" | "Creative"
    : "Friendly";
  const length = ["Short", "Medium", "Long"].includes(body.length || "")
    ? body.length as "Short" | "Medium" | "Long"
    : "Medium";
  const variations = Number.isInteger(body.variations)
    ? Math.min(Math.max(body.variations || 1, 1), 5)
    : 3;
  const config = aiProviderConfig();

  try {
    const result = await generateAIContent({ prompt, platform, tone, length, variations });
    getDatabase().prepare(`
      INSERT INTO ai_usage
        (id, user_id, provider, model, operation, tone, length, variations, success, input_tokens, output_tokens, error_code, created_at)
      VALUES (?, ?, ?, ?, 'generate', ?, ?, ?, 1, ?, ?, NULL, ?)
    `).run(
      randomBytes(16).toString("hex"),
      user.id,
      result.provider,
      result.model,
      tone,
      length,
      result.variations.length,
      result.inputTokens,
      result.outputTokens,
      Date.now(),
    );
    return NextResponse.json({ ...result, providerConfigured: true });
  } catch (error) {
    const providerError = error instanceof AIProviderError
      ? error
      : new AIProviderError("AI_PROVIDER_ERROR", "AI generation failed.");
    getDatabase().prepare(`
      INSERT INTO ai_usage
        (id, user_id, provider, model, operation, tone, length, variations, success, input_tokens, output_tokens, error_code, created_at)
      VALUES (?, ?, ?, ?, 'generate', ?, ?, ?, 0, NULL, NULL, ?, ?)
    `).run(
      randomBytes(16).toString("hex"),
      user.id,
      config.provider,
      config.model,
      tone,
      length,
      variations,
      providerError.code,
      Date.now(),
    );
    const status = providerError.code === "AI_PROVIDER_NOT_CONFIGURED" ? 503 : 502;
    return NextResponse.json({ error: providerError.message, code: providerError.code }, { status });
  }
}
