import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as healthGET } from "@/app/api/health/route";
import { POST as analyzePOST } from "@/app/api/analyze/route";
import {
  DEFAULT_FALLBACK_MODEL,
  DEFAULT_GEMINI_MODEL,
  GeminiAnalysisError,
  analyzeWithGemini,
  type GeminiClientLike,
} from "@/lib/gemini";
import {
  analyzeWithConfiguredProvider,
  analyzeWithOpenAICompatible,
} from "@/lib/ai-provider";
import { checkRateLimit, resetRateLimiter } from "@/lib/rate-limit";

const SAMPLE_VALID_JSON = JSON.stringify({
  requirements: [
    {
      id: "req-1",
      title: "Online payments",
      description: "Accept payments online during booking.",
      status: "Confirmed",
      category: "Payments",
      sourcePhrase: "pay online",
      rationale: "Directly requested by client.",
    },
    {
      id: "req-2",
      title: "Hallucinated SSO",
      description: "Enterprise SSO login.",
      status: "Unclear",
      category: "Auth",
      sourcePhrase: "Okta enterprise SSO",
      rationale: "Fabricated quote to test grounding.",
    },
  ],
  vaguePhrases: [
    {
      id: "vp-1",
      phrase: "fast",
      issue: "Unmeasurable speed goal.",
      suggestedClarification: "Load in under 2.5s on mobile.",
    },
  ],
  unansweredDecisions: [
    {
      id: "dec-1",
      topic: "Payment provider",
      whyItMatters: "Impacts fees and payout rules.",
      impact: "High",
    },
  ],
  projectBrief: {
    title: "Fast Booking App",
    summary: "Online booking MVP with payments.",
    goals: ["Let customers pay online"],
    targetUsers: ["End customers"],
    scopeIn: ["Online booking", "Payments"],
    scopeOut: ["Mobile apps"],
    constraints: ["Fast load target TBD"],
    timelineAndBudget: "Not specified.",
  },
  deliverables: [
    {
      id: "del-1",
      item: "Checkout integration",
      description: "Accept online payments.",
      linkedRequirementIds: ["req-1"],
    },
  ],
  clientQuestions: [
    {
      id: "q-1",
      question: "Which payment provider should we integrate?",
      priority: "P0",
      reason: "Blocks checkout setup.",
      linkedItem: "req-1",
    },
  ],
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetRateLimiter();
});

describe("GET /api/health", () => {
  it("reports geminiConfigured=false without leaking secrets", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_MODEL", "");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("AI_BASE_URL", "");
    vi.stubEnv("AI_API_KEY", "");
    vi.stubEnv("AI_MODEL", "");
    const res = await healthGET();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toEqual({
      ok: true,
      geminiConfigured: false,
      provider: "gemini",
      model: DEFAULT_GEMINI_MODEL,
    });
  });

  it("reports geminiConfigured=true when key is present without returning it", async () => {
    vi.stubEnv("GEMINI_API_KEY", "secret-test-key-12345");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.5-flash-lite");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("AI_BASE_URL", "");
    vi.stubEnv("AI_API_KEY", "");
    vi.stubEnv("AI_MODEL", "");
    const res = await healthGET();
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).not.toContain("secret-test-key-12345");
    expect(JSON.parse(text)).toEqual({
      ok: true,
      geminiConfigured: true,
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
    });
  });

  it("reports openai-compatible provider when configured without leaking secrets", async () => {
    vi.stubEnv("AI_PROVIDER", "openai-compatible");
    vi.stubEnv("AI_BASE_URL", "https://api.groq.com/openai/v1");
    vi.stubEnv("AI_API_KEY", "gsk_super_secret_key");
    vi.stubEnv("AI_MODEL", "llama-3.3-70b-versatile");
    const res = await healthGET();
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).not.toContain("gsk_super_secret_key");
    expect(JSON.parse(text)).toEqual({
      ok: true,
      geminiConfigured: true,
      provider: "openai-compatible",
      model: "llama-3.3-70b-versatile",
    });
  });
});

describe("POST /api/analyze", () => {
  it("returns 400 on overly short input", async () => {
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inputText: "hi" }),
    });
    const res = await analyzePOST(req);
    expect(res.status).toBe(400);
  });

  it("returns clearly labeled Demo Mode when GEMINI_API_KEY is missing", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inputText: "Build a fast booking portal where customers pay online.",
      }),
    });
    const res = await analyzePOST(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.meta.mode).toBe("demo");
    expect(json.meta.notice).toContain("GEMINI_API_KEY");
  });

  it("returns 503 MISSING_API_KEY when allowDemoFallback is false", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inputText: "Build a fast booking portal where customers pay online.",
        allowDemoFallback: false,
      }),
    });
    const res = await analyzePOST(req);
    const json = await res.json();
    expect(res.status).toBe(503);
    expect(json.code).toBe("MISSING_API_KEY");
  });
});

describe("analyzeWithGemini", () => {
  it("parses valid structured output and verifies sourcePhrase grounding", async () => {
    const fakeClient: GeminiClientLike = {
      generateJson: async () => SAMPLE_VALID_JSON,
    };

    const result = await analyzeWithGemini(
      "Build a fast booking portal where customers pay online.",
      { client: fakeClient, model: "gemini-3.5-flash-lite" }
    );

    expect(result.meta.mode).toBe("gemini");
    expect(result.meta.model).toBe("gemini-3.5-flash-lite");
    expect(result.requirements[0].sourceVerified).toBe(true);
    expect(result.requirements[1].sourceVerified).toBe(false);
    expect(result.meta.groundingStats).toEqual({
      totalWithSource: 2,
      verified: 1,
      unverified: 1,
    });
  });

  it("maps 429 quota errors to QUOTA_EXHAUSTED", async () => {
    const fakeClient: GeminiClientLike = {
      generateJson: async () => {
        const err = new Error("RESOURCE_EXHAUSTED: quota exceeded") as Error & {
          status: number;
        };
        err.status = 429;
        throw err;
      },
    };

    await expect(
      analyzeWithGemini("Build a booking site where customers pay online.", {
        client: fakeClient,
      })
    ).rejects.toMatchObject({
      code: "QUOTA_EXHAUSTED",
      httpStatus: 429,
    });
  });

  it("maps malformed JSON to INVALID_OUTPUT (502)", async () => {
    const fakeClient: GeminiClientLike = {
      generateJson: async () => "{ not valid json",
    };

    await expect(
      analyzeWithGemini("Build a booking site where customers pay online.", {
        client: fakeClient,
      })
    ).rejects.toBeInstanceOf(GeminiAnalysisError);

    await expect(
      analyzeWithGemini("Build a booking site where customers pay online.", {
        client: fakeClient,
      })
    ).rejects.toMatchObject({
      code: "INVALID_OUTPUT",
      httpStatus: 502,
    });
  });

  it("falls back to DEFAULT_FALLBACK_MODEL when default model returns 503", async () => {
    const calledModels: string[] = [];
    const fakeClient: GeminiClientLike = {
      generateJson: async ({ model }) => {
        calledModels.push(model);
        if (model === DEFAULT_GEMINI_MODEL) {
          const err = new Error("503 UNAVAILABLE: high demand") as Error & {
            status: number;
          };
          err.status = 503;
          throw err;
        }
        return SAMPLE_VALID_JSON;
      },
    };

    const result = await analyzeWithGemini(
      "Build a fast booking portal where customers pay online.",
      { client: fakeClient, model: DEFAULT_GEMINI_MODEL }
    );

    expect(calledModels).toEqual([DEFAULT_GEMINI_MODEL, DEFAULT_FALLBACK_MODEL]);
    expect(result.meta.mode).toBe("gemini");
    expect(result.meta.model).toBe(DEFAULT_FALLBACK_MODEL);
  });

  it("maps persistent 503 across all candidate models to MODEL_UNAVAILABLE (503)", async () => {
    const fakeClient: GeminiClientLike = {
      generateJson: async () => {
        const err = new Error("503 UNAVAILABLE: high demand") as Error & {
          status: number;
        };
        err.status = 503;
        throw err;
      },
    };

    await expect(
      analyzeWithGemini("Build a booking site where customers pay online.", {
        client: fakeClient,
        model: DEFAULT_GEMINI_MODEL,
      })
    ).rejects.toMatchObject({
      code: "MODEL_UNAVAILABLE",
      httpStatus: 503,
    });
  });
});

describe("analyzeWithOpenAICompatible", () => {
  it("parses OpenAI-compatible JSON, strips fences, and verifies grounding", async () => {
    const fakeFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "```json\n" + SAMPLE_VALID_JSON + "\n```",
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as unknown as typeof fetch;

    const result = await analyzeWithOpenAICompatible(
      "Build a fast booking portal where customers pay online.",
      {
        apiKey: "test-openai-key",
        baseUrl: "https://api.groq.com/openai/v1/",
        model: "llama-3.3-70b-versatile",
        fetchFn: fakeFetch,
      }
    );

    expect(fakeFetch).toHaveBeenCalledWith(
      "https://api.groq.com/openai/v1/chat/completions",
      expect.objectContaining({ method: "POST" })
    );
    expect(result.meta.mode).toBe("gemini");
    expect(result.meta.model).toBe("llama-3.3-70b-versatile");
    expect(result.requirements[0].sourceVerified).toBe(true);
    expect(result.requirements[1].sourceVerified).toBe(false);
    expect(result.meta.groundingStats).toEqual({
      totalWithSource: 2,
      verified: 1,
      unverified: 1,
    });
  });

  it("maps 429 rate limits to QUOTA_EXHAUSTED (429)", async () => {
    const fakeFetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: { message: "Rate limit reached" } }), {
        status: 429,
      })
    ) as unknown as typeof fetch;

    await expect(
      analyzeWithOpenAICompatible("Build a booking site where customers pay online.", {
        apiKey: "test-key",
        baseUrl: "https://api.groq.com/openai/v1",
        model: "llama-3.3-70b-versatile",
        fetchFn: fakeFetch,
      })
    ).rejects.toMatchObject({
      code: "QUOTA_EXHAUSTED",
      httpStatus: 429,
    });
  });

  it("maps 401/403 auth errors to PROVIDER_AUTH_ERROR (502) without leaking key", async () => {
    const secret = "secret-provider-token-xyz";
    const fakeFetch = vi.fn(async () =>
      new Response("Unauthorized", { status: 401 })
    ) as unknown as typeof fetch;

    await expect(
      analyzeWithOpenAICompatible("Build a booking site where customers pay online.", {
        apiKey: secret,
        baseUrl: "https://api.groq.com/openai/v1",
        model: "llama-3.3-70b-versatile",
        fetchFn: fakeFetch,
      })
    ).rejects.toSatisfy((err: GeminiAnalysisError) => {
      return (
        err.code === "PROVIDER_AUTH_ERROR" &&
        err.httpStatus === 502 &&
        !err.message.includes(secret)
      );
    });
  });

  it("maps 404 or invalid model 400 to INVALID_MODEL (400)", async () => {
    const fakeFetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: { message: "Model not found" } }), {
        status: 404,
      })
    ) as unknown as typeof fetch;

    await expect(
      analyzeWithOpenAICompatible("Build a booking site where customers pay online.", {
        apiKey: "test-key",
        baseUrl: "https://api.groq.com/openai/v1",
        model: "nonexistent-model",
        fetchFn: fakeFetch,
      })
    ).rejects.toMatchObject({
      code: "INVALID_MODEL",
      httpStatus: 400,
    });
  });

  it("maps 503 outage to MODEL_UNAVAILABLE (503) and network failure to UPSTREAM_ERROR (502)", async () => {
    const outageFetch = vi.fn(async () =>
      new Response("Service Unavailable", { status: 503 })
    ) as unknown as typeof fetch;

    await expect(
      analyzeWithOpenAICompatible("Build a booking site where customers pay online.", {
        apiKey: "test-key",
        baseUrl: "https://api.groq.com/openai/v1",
        model: "llama-3.3-70b-versatile",
        fetchFn: outageFetch,
      })
    ).rejects.toMatchObject({
      code: "MODEL_UNAVAILABLE",
      httpStatus: 503,
    });

    const networkFetch = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    }) as unknown as typeof fetch;

    await expect(
      analyzeWithOpenAICompatible("Build a booking site where customers pay online.", {
        apiKey: "test-key",
        baseUrl: "https://api.groq.com/openai/v1",
        model: "llama-3.3-70b-versatile",
        fetchFn: networkFetch,
      })
    ).rejects.toMatchObject({
      code: "UPSTREAM_ERROR",
      httpStatus: 502,
    });
  });
});

describe("per-IP rate limiting", () => {
  it("allows requests within window, blocks excess, and resets after window expires", () => {
    const start = 1_700_000_000_000;
    const first = checkRateLimit("203.0.113.10", {
      maxRequests: 2,
      windowMs: 60_000,
      now: start,
    });
    const second = checkRateLimit("203.0.113.10", {
      maxRequests: 2,
      windowMs: 60_000,
      now: start + 1_000,
    });
    const blocked = checkRateLimit("203.0.113.10", {
      maxRequests: 2,
      windowMs: 60_000,
      now: start + 2_000,
    });
    const afterWindow = checkRateLimit("203.0.113.10", {
      maxRequests: 2,
      windowMs: 60_000,
      now: start + 61_001,
    });

    expect(first).toMatchObject({ allowed: true, remaining: 1 });
    expect(second).toMatchObject({ allowed: true, remaining: 0 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(afterWindow).toMatchObject({ allowed: true, remaining: 1 });
  });

  it("returns 429 RATE_LIMITED per IP on POST /api/analyze without blocking other IPs", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("RATE_LIMIT_MAX_REQUESTS", "2");
    vi.stubEnv("RATE_LIMIT_WINDOW_SECONDS", "60");

    const makeReq = (ip: string) =>
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({
          inputText: "Build a fast booking portal where customers pay online.",
        }),
      });

    const res1 = await analyzePOST(makeReq("198.51.100.1"));
    const res2 = await analyzePOST(makeReq("198.51.100.1"));
    const res3 = await analyzePOST(makeReq("198.51.100.1"));
    const otherIpRes = await analyzePOST(makeReq("198.51.100.2"));

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(res3.status).toBe(429);
    expect(res3.headers.get("Retry-After")).toBeTruthy();

    const body3 = await res3.json();
    expect(body3.code).toBe("RATE_LIMITED");
    expect(body3.retryAfterSeconds).toBeGreaterThan(0);
    expect(otherIpRes.status).toBe(200);
  });
});

describe("cross-provider fallback", () => {
  it("falls back from Gemini (429) to configured OpenAI-compatible backup with grounding", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "gemini-secret-key");
    vi.stubEnv("AI_BASE_URL", "https://api.groq.com/openai/v1");
    vi.stubEnv("AI_API_KEY", "openai-secret-key");
    vi.stubEnv("AI_MODEL", "llama-3.3-70b-versatile");

    const runGemini = vi.fn(async () => {
      throw new GeminiAnalysisError("QUOTA_EXHAUSTED", "Quota hit", 429);
    });
    const runOpenAICompatible = vi.fn(async (inputText: string) =>
      analyzeWithOpenAICompatible(inputText, {
        apiKey: "openai-secret-key",
        baseUrl: "https://api.groq.com/openai/v1",
        model: "llama-3.3-70b-versatile",
        fetchFn: vi.fn(async () =>
          new Response(
            JSON.stringify({
              choices: [{ message: { content: SAMPLE_VALID_JSON } }],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        ) as unknown as typeof fetch,
      })
    );

    const result = await analyzeWithConfiguredProvider(
      "Build a fast booking portal where customers pay online.",
      { runGemini, runOpenAICompatible }
    );

    expect(runGemini).toHaveBeenCalledTimes(1);
    expect(runOpenAICompatible).toHaveBeenCalledTimes(1);
    expect(result.meta.mode).toBe("gemini");
    expect(result.meta.model).toBe("llama-3.3-70b-versatile");
    expect(result.meta.notice).toContain("backup provider");
    expect(result.requirements[0].sourceVerified).toBe(true);
    expect(result.requirements[1].sourceVerified).toBe(false);
  });

  it("falls back from OpenAI-compatible (503) to Gemini backup", async () => {
    vi.stubEnv("AI_PROVIDER", "openai-compatible");
    vi.stubEnv("AI_BASE_URL", "https://api.groq.com/openai/v1");
    vi.stubEnv("AI_API_KEY", "openai-secret-key");
    vi.stubEnv("AI_MODEL", "llama-3.3-70b-versatile");
    vi.stubEnv("GEMINI_API_KEY", "gemini-secret-key");

    const runOpenAICompatible = vi.fn(async () => {
      throw new GeminiAnalysisError("MODEL_UNAVAILABLE", "503 outage", 503);
    });
    const runGemini = vi.fn(async (inputText: string) =>
      analyzeWithGemini(inputText, {
        client: { generateJson: async () => SAMPLE_VALID_JSON },
        model: "gemini-3.5-flash-lite",
      })
    );

    const result = await analyzeWithConfiguredProvider(
      "Build a fast booking portal where customers pay online.",
      { runGemini, runOpenAICompatible }
    );

    expect(runOpenAICompatible).toHaveBeenCalledTimes(1);
    expect(runGemini).toHaveBeenCalledTimes(1);
    expect(result.meta.model).toBe("gemini-3.5-flash-lite");
    expect(result.requirements[0].sourceVerified).toBe(true);
  });

  it("stops after trying backup once when both primary and backup fail, without leaking secrets", async () => {
    const geminiSecret = "AIzaSySecretGeminiKey999";
    const openaiSecret = "gsk_SecretOpenAIKey999";
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", geminiSecret);
    vi.stubEnv("AI_BASE_URL", "https://api.groq.com/openai/v1");
    vi.stubEnv("AI_API_KEY", openaiSecret);
    vi.stubEnv("AI_MODEL", "llama-3.3-70b-versatile");

    const runGemini = vi.fn(async () => {
      throw new GeminiAnalysisError("QUOTA_EXHAUSTED", "Primary quota reached.", 429);
    });
    const runOpenAICompatible = vi.fn(async () => {
      throw new GeminiAnalysisError("MODEL_UNAVAILABLE", "Backup unavailable.", 503);
    });

    await expect(
      analyzeWithConfiguredProvider(
        "Build a fast booking portal where customers pay online.",
        { runGemini, runOpenAICompatible }
      )
    ).rejects.toSatisfy((err: GeminiAnalysisError) => {
      return (
        err.code === "MODEL_UNAVAILABLE" &&
        err.httpStatus === 503 &&
        !err.message.includes(geminiSecret) &&
        !err.message.includes(openaiSecret)
      );
    });

    expect(runGemini).toHaveBeenCalledTimes(1);
    expect(runOpenAICompatible).toHaveBeenCalledTimes(1);
  });

  it("does not fall back on non-429/503 errors such as PROVIDER_AUTH_ERROR", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "gemini-secret-key");
    vi.stubEnv("AI_BASE_URL", "https://api.groq.com/openai/v1");
    vi.stubEnv("AI_API_KEY", "openai-secret-key");
    vi.stubEnv("AI_MODEL", "llama-3.3-70b-versatile");

    const runGemini = vi.fn(async () => {
      throw new GeminiAnalysisError("PROVIDER_AUTH_ERROR", "Auth failed.", 502);
    });
    const runOpenAICompatible = vi.fn();

    await expect(
      analyzeWithConfiguredProvider(
        "Build a fast booking portal where customers pay online.",
        { runGemini, runOpenAICompatible }
      )
    ).rejects.toMatchObject({
      code: "PROVIDER_AUTH_ERROR",
      httpStatus: 502,
    });

    expect(runGemini).toHaveBeenCalledTimes(1);
    expect(runOpenAICompatible).not.toHaveBeenCalled();
  });
});
