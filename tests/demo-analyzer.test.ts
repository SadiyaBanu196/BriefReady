import { describe, expect, it } from "vitest";
import { buildDemoAnalysis } from "@/lib/demo-analyzer";
import { SAMPLE_BRIEFS } from "@/lib/samples";
import { AnalysisResultSchema } from "@/lib/schema";

describe("demo-analyzer", () => {
  it("produces schema-valid grounded results for every built-in sample", () => {
    for (const sample of SAMPLE_BRIEFS) {
      const result = buildDemoAnalysis(
        sample.text,
        "Demo mode: API key not configured."
      );
      expect(() => AnalysisResultSchema.parse(result)).not.toThrow();
      expect(result.meta.mode).toBe("demo");
      expect(result.meta.model).toBe("deterministic-demo");
      expect(result.meta.notice).toContain("API key not configured");
      expect(result.meta.groundingStats.unverified).toBe(0);
      expect(result.meta.groundingStats.verified).toBeGreaterThan(0);
    }
  });

  it("analyzes custom vague client text honestly in demo mode", () => {
    const customText =
      "We need a super fast, modern portal to track supplier orders ASAP and keep costs lean.";
    const result = buildDemoAnalysis(customText, "Demo fallback active.");
    expect(() => AnalysisResultSchema.parse(result)).not.toThrow();
    expect(result.meta.mode).toBe("demo");
    expect(result.vaguePhrases.length).toBeGreaterThan(0);
    expect(result.requirements.some((r) => r.status === "Missing")).toBe(true);
    expect(result.clientQuestions.some((q) => q.priority === "P0")).toBe(true);
  });
});
