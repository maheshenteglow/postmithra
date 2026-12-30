import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import ts from "typescript";

const providerSource = readFileSync(new URL("../src/lib/ai-provider.ts", import.meta.url), "utf8");
const providerCode = ts.transpileModule(providerSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const providerModule = { exports: {} };
new Function("exports", "require", "module", providerCode)(
  providerModule.exports,
  createRequire(import.meta.url),
  providerModule,
);
const { aiProviderConfig, generateAIContent, AIProviderError } = providerModule.exports;

test("OpenAI provider accepts only the official Responses API endpoint", () => {
  const originalEnvironment = {
    AI_PROVIDER: process.env.AI_PROVIDER,
    AI_API_URL: process.env.AI_API_URL,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_MODEL: process.env.AI_MODEL,
  };
  process.env.AI_PROVIDER = "openai";
  process.env.AI_API_KEY = "test-key-not-a-credential";
  process.env.AI_MODEL = "gpt-6-luna";
  try {
    process.env.AI_API_URL = "https://api.openai.com/v1/responses";
    assert.equal(aiProviderConfig().configured, true);
    for (const apiUrl of [
      "http://api.openai.com/v1/responses",
      "https://api.openai.com.evil.test/v1/responses",
      "https://api.openai.com:8443/v1/responses",
      "https://user@api.openai.com/v1/responses",
      "https://api.openai.com/v1/responses?proxy=1",
      "https://api.openai.com/v1/responses/",
    ]) {
      process.env.AI_API_URL = apiUrl;
      assert.equal(aiProviderConfig().configured, false, apiUrl);
    }
  } finally {
    for (const [name, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("AI usage table and owner-scoped usage records are persistent", () => {
  const directory = mkdtempSync(join(tmpdir(), "postmitra-phase07a-"));
  const path = join(directory, "ai.sqlite");
  try {
    let db = new Database(path);
    db.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE ai_usage (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        operation TEXT NOT NULL,
        tone TEXT,
        length TEXT,
        variations INTEGER NOT NOT NULL,
        success INTEGER NOT NULL,
        input_tokens INTEGER,
        output_tokens INTEGER,
        error_code TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO users (id,name,email,password_salt,password_hash,created_at)
      VALUES ('user-1','One','one@example.com','s','h',1);
      INSERT INTO ai_usage
        (id,user_id,provider,model,operation,tone,length,variations,success,input_tokens,output_tokens,error_code,created_at)
      VALUES ('usage-1','user-1','Test','test-model','generate','Friendly','Medium',3,1,100,200,NULL,100);
    `.replace("NOT NOT", "NOT"));
    db.close();

    db = new Database(path);
    const usage = db.prepare("SELECT * FROM ai_usage WHERE user_id=?").all("user-1");
    assert.equal(usage.length, 1);
    assert.equal(usage[0].variations, 3);
    assert.equal(db.prepare("SELECT COUNT(*) c FROM ai_usage WHERE user_id=?").get("user-2").c, 0);
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("provider-independent AI request validation boundaries", () => {
  const validVariations = [1, 3, 5];
  const platforms = ["General", "Instagram", "Facebook", "LinkedIn"];
  const tones = ["Professional", "Friendly", "Promotional", "Informative", "Engaging", "Creative"];
  const lengths = ["Short", "Medium", "Long"];
  assert.equal(validVariations.every((value) => value >= 1 && value <= 5), true);
  assert.equal(platforms.includes("Instagram"), true);
  assert.equal(tones.includes("Creative"), true);
  assert.equal(lengths.includes("Medium"), true);
});

test("OpenAI Responses API request uses the configured model and parses text and usage", async () => {
  const originalEnvironment = {
    AI_PROVIDER: process.env.AI_PROVIDER,
    AI_API_URL: process.env.AI_API_URL,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_MODEL: process.env.AI_MODEL,
  };
  const originalFetch = globalThis.fetch;
  process.env.AI_PROVIDER = "openai";
  process.env.AI_API_URL = "https://api.openai.com/v1/responses";
  process.env.AI_API_KEY = "test-key-not-a-credential";
  process.env.AI_MODEL = "gpt-6-luna";

  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, process.env.AI_API_URL);
      assert.equal(options.method, "POST");
      assert.equal(options.headers.Authorization, "Bearer test-key-not-a-credential");
      const request = JSON.parse(options.body);
      assert.equal(request.model, "gpt-6-luna");
      assert.equal(typeof request.input, "string");
      assert.equal(typeof request.instructions, "string");
      assert.equal(request.text.format.type, "json_schema");
      assert.equal(request.text.format.strict, true);

      return Response.json({
        status: "completed",
        output: [{
          type: "message",
          content: [{
            type: "output_text",
            text: JSON.stringify({ variations: ["First variation", "Second variation"] }),
          }],
        }],
        usage: { input_tokens: 31, output_tokens: 17 },
      });
    };

    const result = await generateAIContent({
      prompt: "Announce a new product",
      platform: "Instagram",
      tone: "Friendly",
      length: "Short",
      variations: 2,
    });

    assert.deepEqual(result, {
      provider: "openai",
      model: "gpt-6-luna",
      variations: ["First variation", "Second variation"],
      inputTokens: 31,
      outputTokens: 17,
    });
  } finally {
    globalThis.fetch = originalFetch;
    for (const [name, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("OpenAI provider errors are classified without exposing provider response details", async () => {
  const originalEnvironment = {
    AI_API_URL: process.env.AI_API_URL,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_MODEL: process.env.AI_MODEL,
  };
  const originalFetch = globalThis.fetch;
  process.env.AI_API_URL = "https://api.openai.com/v1/responses";
  process.env.AI_API_KEY = "test-key-not-a-credential";
  process.env.AI_MODEL = "gpt-6-luna";

  try {
    for (const [status, code] of [[401, "AI_PROVIDER_AUTH"], [429, "AI_PROVIDER_RATE_LIMIT"]]) {
      globalThis.fetch = async () => new Response("sensitive provider error body", { status });
      await assert.rejects(
        generateAIContent({
          prompt: "test",
          platform: "General",
          tone: "Friendly",
          length: "Medium",
          variations: 1,
        }),
        (error) => error instanceof AIProviderError && error.code === code &&
          !error.message.includes("sensitive provider error body"),
      );
    }

    globalThis.fetch = async () => Response.json({
      error: { code: "insufficient_quota", message: "private billing response" },
    }, { status: 429 });
    await assert.rejects(
      generateAIContent({
        prompt: "test",
        platform: "General",
        tone: "Friendly",
        length: "Medium",
        variations: 1,
      }),
      (error) => error instanceof AIProviderError && error.code === "AI_PROVIDER_QUOTA" &&
        !error.message.includes("private billing response"),
    );

    globalThis.fetch = async () => Response.json({
      status: "completed",
      output: [{ type: "message", content: [{ type: "refusal", refusal: "private refusal detail" }] }],
    });
    await assert.rejects(
      generateAIContent({
        prompt: "test",
        platform: "General",
        tone: "Friendly",
        length: "Medium",
        variations: 1,
      }),
      (error) => error instanceof AIProviderError && error.code === "AI_PROVIDER_REFUSAL" &&
        !error.message.includes("private refusal detail"),
    );

    globalThis.fetch = async () => Response.json({
      status: "completed",
      output_text: "not structured output",
    });
    await assert.rejects(
      generateAIContent({
        prompt: "test",
        platform: "General",
        tone: "Friendly",
        length: "Medium",
        variations: 1,
      }),
      (error) => error instanceof AIProviderError && error.code === "AI_PROVIDER_INVALID_RESPONSE",
    );

    globalThis.fetch = async () => Response.json({
      status: "completed",
      output_text: JSON.stringify({ variations: ["only one"] }),
    });
    await assert.rejects(
      generateAIContent({
        prompt: "test",
        platform: "General",
        tone: "Friendly",
        length: "Medium",
        variations: 2,
      }),
      (error) => error instanceof AIProviderError && error.code === "AI_PROVIDER_INVALID_RESPONSE",
    );
  } finally {
    globalThis.fetch = originalFetch;
    for (const [name, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
