import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as healthGET } from "@/app/api/health/route";
import { POST as analyzePOST } from "@/app/api/analyze/route";
import {
  DEFAULT_GEMINI_MODEL,
  GeminiAnalysisError,
  analyzeWithGemini,
  type GeminiClientLike,
} from "@/lib/gemini";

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
});

describe("GET /api/health", () => {
  it("reports geminiConfigured=false without leaking secrets", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_MODEL", "");
    const res = await healthGET();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toEqual({
      ok: true,
      geminiConfigured: false,
      model: DEFAULT_GEMINI_MODEL,
    });
  });

  it("reports geminiConfigured=true when key is present without returning it", async () => {
    vi.stubEnv("GEMINI_API_KEY", "secret-test-key-12345");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.5-flash-lite");
    const res = await healthGET();
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).not.toContain("secret-test-key-12345");
    expect(JSON.parse(text)).toEqual({
      ok: true,
      geminiConfigured: true,
      model: "gemini-3.5-flash-lite",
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
});
