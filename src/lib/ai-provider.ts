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
  output_text?: string;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string; refusal?: string }>;
  }>;
  usage?: { input_tokens?: number; output_tokens?: number };
};

export function aiProviderConfig() {
  return {
    configured: Boolean(
      process.env.AI_API_KEY?.trim() &&
        process.env.AI_API_URL?.trim() &&
        process.env.AI_MODEL?.trim(),
    ),
    provider: process.env.AI_PROVIDER?.trim() || "openai",
    model: process.env.AI_MODEL?.trim() || "not-configured",
  };
}

export async function generateAIContent(request: AIRequest): Promise<AIResult> {
  const apiKey = process.env.AI_API_KEY?.trim();
  const apiUrl = process.env.AI_API_URL?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (!apiKey || !apiUrl || !model) {
    throw new AIProviderError(
      "AI_PROVIDER_NOT_CONFIGURED",
      "AI generation is not configured. Set AI_API_URL, AI_API_KEY, and AI_MODEL.",
    );
  }

  const instructions =
    "You are a social media content assistant. Follow the requested platform, tone, and length. " +
    "Return exactly the requested number of distinct variations in the required JSON format. " +
    "Include relevant hashtags only when useful.";
  const input =
    `${request.prompt}\n\nPlatform: ${request.platform}\nTone: ${request.tone}\n` +
    `Length: ${request.length}\nReturn exactly ${request.variations} distinct variations.`;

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

  let variations: string[] = [];
  try {
    const parsed: unknown = JSON.parse(content);
    const candidate = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && "variations" in parsed
        ? parsed.variations
        : [];
    if (Array.isArray(candidate)) {
      variations = candidate
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  } catch {
    variations = content
      .split(/\n{2,}/)
      .map((item) => item.replace(/^\d+[.)]\s*/, "").trim())
      .filter(Boolean);
  }
  variations = variations.slice(0, request.variations);
  if (variations.length === 0) {
    throw new AIProviderError("AI_PROVIDER_EMPTY_RESPONSE", "The AI provider returned no usable variations.");
  }

  return {
    provider: process.env.AI_PROVIDER?.trim() || "openai",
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
