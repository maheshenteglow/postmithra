export type AIRequest = {
  prompt: string;
  platform: "General" | "Instagram" | "Facebook" | "LinkedIn";
  tone: "Professional" | "Friendly" | "Promotional" | "Informative" | "Engaging" | "Creative";
  length: "Short" | "Medium" | "Long";
  variations: number;
};

export type AIResult = {
  provider: string;
  model: string;
  variations: string[];
  inputTokens: number | null;
  outputTokens: number | null;
};

type OpenAIResponse = {
  status?: string;
  incomplete_details?: { reason?: string };
  output_text?: string;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string; refusal?: string }>;
  }>;
  usage?: { input_tokens?: number; output_tokens?: number };
  error?: { code?: string; type?: string };
};

export function aiProviderConfig() {
  const provider = process.env.AI_PROVIDER?.trim() || "openai";
  const apiUrl = process.env.AI_API_URL?.trim() || "";
  let officialResponsesEndpoint = false;
  try {
    const url = new URL(apiUrl);
    officialResponsesEndpoint =
      url.protocol === "https:" &&
      url.hostname === "api.openai.com" &&
      url.port === "" &&
      url.username === "" &&
      url.password === "" &&
      url.pathname === "/v1/responses" &&
      url.search === "" &&
      url.hash === "";
  } catch {
    officialResponsesEndpoint = false;
  }
  return {
    configured: Boolean(
      provider === "openai" &&
      officialResponsesEndpoint &&
      process.env.AI_API_KEY?.trim() &&
        process.env.AI_MODEL?.trim(),
    ),
    provider,
    model: process.env.AI_MODEL?.trim() || "not-configured",
  };
}

export async function generateAIContent(request: AIRequest): Promise<AIResult> {
  const provider = process.env.AI_PROVIDER?.trim() || "openai";
  const apiKey = process.env.AI_API_KEY?.trim();
  const apiUrl = process.env.AI_API_URL?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (provider !== "openai") {
    throw new AIProviderError("AI_PROVIDER_UNSUPPORTED", "The configured AI provider is not supported.");
  }
  if (!apiKey || !apiUrl || !model || !aiProviderConfig().configured) {
    throw new AIProviderError(
      "AI_PROVIDER_NOT_CONFIGURED",
      "AI generation is not configured for the OpenAI Responses API.",
    );
  }

  const instructions =
    "You are a social media marketing assistant. Create accurate, publish-ready copy using only facts in the brief. " +
    "Follow the selected platform, tone, and length. Each distinct variation should contain a strong caption or " +
    "description, a suitable marketing message or call to action when appropriate, and platform-appropriate relevant " +
    "hashtags. Do not invent product claims, prices, dates, or business details. Return exactly the requested number " +
    "of variations in the required JSON format.";
  const input =
    `${request.prompt}\n\nPlatform: ${request.platform}\nTone: ${request.tone}\n` +
    `Length: ${request.length} (${request.length === "Short" ? "about 30-50 words" : request.length === "Long" ? "about 150-220 words" : "about 70-120 words"})\n` +
    `Return exactly ${request.variations} distinct variations.`;

  let response: Response;
  try {
    response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        instructions,
        input,
        reasoning: { effort: "low" },
        max_output_tokens: 4096,
        text: {
          format: {
            type: "json_schema",
            name: "social_content_variations",
            strict: true,
            schema: {
              type: "object",
              properties: {
                variations: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["variations"],
              additionalProperties: false,
            },
          },
        },
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new AIProviderError("AI_PROVIDER_TIMEOUT", "The AI provider timed out. Please try again.");
    }
    throw new AIProviderError("AI_PROVIDER_UNAVAILABLE", "The AI provider could not be reached.");
  }

  if (!response.ok) {
    let providerCode = "";
    try {
      const errorBody = (await response.json()) as OpenAIResponse;
      providerCode = `${errorBody.error?.code || ""} ${errorBody.error?.type || ""}`.toLowerCase();
    } catch {
      providerCode = "";
    }
    if (
      response.status === 402 ||
      providerCode.includes("insufficient_quota") ||
      providerCode.includes("billing_hard_limit")
    ) {
      throw new AIProviderError(
        "AI_PROVIDER_QUOTA",
        "The OpenAI account has insufficient API credits. Check its billing and usage limits.",
      );
    }
    if (response.status === 429) {
      throw new AIProviderError("AI_PROVIDER_RATE_LIMIT", "The AI provider rate limit was reached. Try again later.");
    }
    if (response.status === 401 || response.status === 403) {
      throw new AIProviderError("AI_PROVIDER_AUTH", "The AI provider credentials are invalid or lack permission.");
    }
    throw new AIProviderError("AI_PROVIDER_ERROR", `The AI provider returned HTTP ${response.status}.`);
  }

  let data: OpenAIResponse;
  try {
    data = (await response.json()) as OpenAIResponse;
  } catch {
    throw new AIProviderError("AI_PROVIDER_INVALID_RESPONSE", "The AI provider returned an invalid response.");
  }

  const refusal = data.output?.flatMap((item) => item.content ?? [])
    .find((item) => item.type === "refusal")?.refusal;
  if (refusal) {
    throw new AIProviderError("AI_PROVIDER_REFUSAL", "The AI provider could not fulfill this content request.");
  }
  if (data.status === "incomplete") {
    throw new AIProviderError("AI_PROVIDER_INCOMPLETE", "The AI provider stopped before completing the variations. Please try again.");
  }

  const content =
    data.output_text?.trim() ||
    data.output?.flatMap((item) => item.content ?? [])
      .filter((item) => item.type === "output_text")
      .map((item) => item.text ?? "")
      .join("\n")
      .trim();
  if (!content) {
    throw new AIProviderError("AI_PROVIDER_EMPTY_RESPONSE", "The AI provider returned no content.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new AIProviderError("AI_PROVIDER_INVALID_RESPONSE", "The AI provider returned an invalid content format.");
  }
  const candidate = parsed && typeof parsed === "object" && !Array.isArray(parsed) && "variations" in parsed
    ? parsed.variations
    : null;
  const variations = Array.isArray(candidate)
    ? candidate
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
    : [];
  if (variations.length !== request.variations) {
    throw new AIProviderError(
      "AI_PROVIDER_INVALID_RESPONSE",
      "The AI provider returned an incomplete set of variations. Please try again.",
    );
  }

  return {
    provider,
    model,
    variations,
    inputTokens: data.usage?.input_tokens ?? null,
    outputTokens: data.usage?.output_tokens ?? null,
  };
}

export class AIProviderError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}
