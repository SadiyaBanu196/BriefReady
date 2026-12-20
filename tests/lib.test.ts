import { describe, expect, it } from "vitest";
import {
  AnalyzeRequestSchema,
  MAX_INPUT_CHARS,
  MIN_INPUT_CHARS,
} from "@/lib/schema";
import {
  computeReadinessStats,
  groundAnalysisRequirements,
  isSourcePhraseGrounded,
} from "@/lib/grounding";
import {
  buildMarkdownFilename,
  formatAnalysisAsMarkdown,
  formatDeliverablesAsMarkdown,
  formatQuestionsAsMarkdown,
} from "@/lib/markdown";

describe("AnalyzeRequestSchema", () => {
  it("trims valid input and defaults allowDemoFallback to true", () => {
    const parsed = AnalyzeRequestSchema.parse({
      inputText: "   We need a simple mobile app to book tutors online.   ",
    });
    expect(parsed.inputText).toBe(
      "We need a simple mobile app to book tutors online."
    );
    expect(parsed.allowDemoFallback).toBe(true);
  });

  it("rejects empty or overly short input", () => {
    const result = AnalyzeRequestSchema.safeParse({ inputText: "   too short " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain(`${MIN_INPUT_CHARS}`);
    }
  });

  it("rejects input exceeding MAX_INPUT_CHARS", () => {
    const result = AnalyzeRequestSchema.safeParse({
      inputText: "a".repeat(MAX_INPUT_CHARS + 1),
    });
    expect(result.success).toBe(false);
  });
});

describe("grounding helpers", () => {
  const input =
    'Build a fast booking portal where customers say “book in 2 clicks” and pay online.';

  it("matches phrases case-insensitively with normalized whitespace and smart quotes", () => {
    expect(
      isSourcePhraseGrounded(input, 'customers say "book in 2 clicks"')
    ).toBe(true);
    expect(
      isSourcePhraseGrounded(input, "FAST   BOOKING   PORTAL")
    ).toBe(true);
    expect(
      isSourcePhraseGrounded(input, "SSO with Okta required")
    ).toBe(false);
  });

  it("flags unverified quotes while counting grounded ones", () => {
    const { requirements, stats } = groundAnalysisRequirements(input, [
      {
        id: "r1",
        title: "Online payment",
        description: "Customers pay online.",
        status: "Confirmed",
        category: "Payments",
        sourcePhrase: "pay online",
        rationale: "Explicitly stated.",
      },
      {
        id: "r2",
        title: "Admin analytics",
        description: "Monthly revenue dashboard.",
        status: "Unclear",
        category: "Analytics",
        sourcePhrase: "monthly revenue dashboard",
        rationale: "Invented quote test.",
      },
      {
        id: "r3",
        title: "Refund policy",
        description: "No refund rules provided.",
        status: "Missing",
        category: "Payments",
        sourcePhrase: null,
        rationale: "Absent from input.",
      },
    ]);

    expect(requirements[0].sourceVerified).toBe(true);
    expect(requirements[1].sourceVerified).toBe(false);
    expect(requirements[2].sourceVerified).toBe(false);
    expect(stats).toEqual({
      totalWithSource: 2,
      verified: 1,
      unverified: 1,
    });
  });

  it("computes readiness stats including empty list safety", () => {
    expect(computeReadinessStats([])).toEqual({
      total: 0,
      confirmed: 0,
      unclear: 0,
      missing: 0,
      scorePercent: 0,
    });
    expect(
      computeReadinessStats([
        { status: "Confirmed" },
        { status: "Unclear" },
        { status: "Missing" },
        { status: "Confirmed" },
      ])
    ).toEqual({
      total: 4,
      confirmed: 2,
      unclear: 1,
      missing: 1,
      scorePercent: 60,
    });
  });
});

describe("markdown formatting", () => {
  it("formats deliverables checklist with check state", () => {
    const md = formatDeliverablesAsMarkdown([
      {
        id: "d1",
        item: "Discovery wireframes",
        description: "Core user flow screens",
        done: true,
        linkedRequirementIds: ["r1"],
      },
      {
        id: "d2",
        item: "Payment integration",
        description: "Checkout setup",
        done: false,
        linkedRequirementIds: [],
      },
    ]);
    expect(md).toContain("- [x] **Discovery wireframes**");
    expect(md).toContain("- [ ] **Payment integration**");
  });

  it("sorts client questions by priority P0 -> P1 -> P2", () => {
    const md = formatQuestionsAsMarkdown([
      {
        id: "q1",
        question: "Any preferred font?",
        priority: "P2",
        reason: "Brand polish",
        linkedItem: "UX",
      },
      {
        id: "q2",
        question: "Which payment provider?",
        priority: "P0",
        reason: "Blocks checkout",
        linkedItem: "Payments",
      },
    ]);
    expect(md.indexOf("[P0]")).toBeLessThan(md.indexOf("[P2]"));
  });

  it("includes explicit mode notice in full markdown export", () => {
    const md = formatAnalysisAsMarkdown({
      meta: {
        mode: "demo",
        model: "deterministic-demo",
        notice: "GEMINI_API_KEY is not configured.",
        analyzedAt: "2026-12-20T10:00:00.000Z",
        groundingStats: { totalWithSource: 1, verified: 1, unverified: 0 },
      },
      inputText: "Build a booking site where customers pay online.",
      requirements: [
        {
          id: "r1",
          title: "Online payment",
          description: "Accept online payments.",
          status: "Confirmed",
          category: "Payments",
          sourcePhrase: "pay online",
          sourceVerified: true,
          rationale: "Explicitly stated.",
        },
      ],
      vaguePhrases: [],
      unansweredDecisions: [],
      projectBrief: {
        title: "Booking Site",
        summary: "Online booking MVP.",
        goals: ["Enable online booking"],
        targetUsers: ["Customers"],
        scopeIn: ["Booking flow"],
        scopeOut: ["Mobile app"],
        constraints: ["No budget specified"],
        timelineAndBudget: "Not specified.",
      },
      deliverables: [
        {
          id: "d1",
          item: "Booking UI",
          description: "Responsive pages",
          done: false,
          linkedRequirementIds: ["r1"],
        },
      ],
      clientQuestions: [
        {
          id: "q1",
          question: "Which payment gateway?",
          priority: "P0",
          reason: "Required for launch",
          linkedItem: "r1",
        },
      ],
    });
    expect(md).toContain("DEMO MODE");
    expect(md).toContain("GEMINI_API_KEY is not configured.");
    expect(md).toContain("# Booking Site");
    expect(md).toContain('[Confirmed] Online payment');
  });

  it("builds clean slugified markdown filenames with fallback", () => {
    expect(buildMarkdownFilename("Fast Booking App (MVP v1)!")).toBe(
      "fast-booking-app-mvp-v1.md"
    );
    expect(buildMarkdownFilename("   ---   ")).toBe("briefready-brief.md");
  });

  it("exports the user's edited brief fields rather than stale initial text", () => {
    const md = formatAnalysisAsMarkdown({
      meta: {
        mode: "gemini",
        model: "gemini-3.5-flash-lite",
        analyzedAt: "2026-12-20T10:00:00.000Z",
        groundingStats: { totalWithSource: 1, verified: 1, unverified: 0 },
      },
      inputText: "Build a booking site where customers pay online.",
      requirements: [
        {
          id: "r1",
          title: "Online payment",
          description: "Accept online payments.",
          status: "Unclear",
          category: "Payments",
          sourcePhrase: "pay online",
          sourceVerified: true,
          rationale: "User marked unclear pending gateway choice.",
        },
      ],
      vaguePhrases: [],
      unansweredDecisions: [],
      projectBrief: {
        title: "Edited Tutor Marketplace Brief",
        summary: "Updated executive summary after client call.",
        goals: ["Launch city-wide booking"],
        targetUsers: ["Local tutors"],
        scopeIn: ["Tutor calendar"],
        scopeOut: ["Video streaming"],
        constraints: ["$5k fixed cap"],
        timelineAndBudget: "6 weeks, $5,000",
      },
      deliverables: [
        {
          id: "d1",
          item: "Stripe Checkout",
          description: "Edited deliverable",
          done: true,
          linkedRequirementIds: ["r1"],
        },
      ],
      clientQuestions: [
        {
          id: "q1",
          question: "Confirm Stripe account owner?",
          priority: "P0",
          reason: "Needed for payouts",
          linkedItem: "r1",
        },
      ],
    });

    expect(md).toContain("# Edited Tutor Marketplace Brief");
    expect(md).toContain("Updated executive summary after client call.");
    expect(md).toContain("6 weeks, $5,000");
    expect(md).toContain("[Unclear] Online payment");
    expect(md).toContain("- [x] **Stripe Checkout**");
    expect(md).toContain("Confirm Stripe account owner?");
  });
});
