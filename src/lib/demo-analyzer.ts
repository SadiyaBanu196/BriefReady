import { groundAnalysisRequirements } from "@/lib/grounding";
import { SAMPLE_BRIEFS } from "@/lib/samples";
import type {
  AnalysisResult,
  ClientQuestion,
  GeminiOutput,
  UnansweredDecision,
  VaguePhrase,
} from "@/lib/schema";

const VAGUE_PATTERNS: Array<{
  pattern: RegExp;
  issue: string;
  suggestion: string;
}> = [
  {
    pattern: /\basap\b|\bsoon\b|\bquickly\b/i,
    issue: "No concrete launch date or milestone deadline is defined.",
    suggestion: "Confirm a target launch date and MVP feature-freeze cutoff.",
  },
  {
    pattern: /\bmodern\b|\bclean\b|\bsimple\b|\bnice\b|\buser[- ]friendly\b/i,
    issue: "Subjective design descriptor without visual references or UX benchmarks.",
    suggestion: "Share 2–3 reference products and define the core primary user flow.",
  },
  {
    pattern: /\bfast\b|\bsuper fast\b|\bscalable\b|\breliable\b/i,
    issue: "Performance/reliability goal lacks a measurable SLA or metric.",
    suggestion: "Set concrete targets (e.g., <2.5s page load, expected concurrent users).",
  },
  {
    pattern: /\bcheap\b|\blean\b|\blow budget\b|\bas little as possible\b/i,
    issue: "Budget range is undefined, risking misaligned architecture choices.",
    suggestion: "Specify a target build budget band and monthly hosting ceiling.",
  },
  {
    pattern: /\bmaybe\b|\blater\b|\bsomehow\b|\blike [a-z0-9]+/i,
    issue: "Tentative or analogy-based wording leaves MVP scope ambiguous.",
    suggestion: "Explicitly place this item in Phase 1 (In Scope) or Phase 2 (Out of Scope).",
  },
];

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);
}

function buildHeuristicOutput(inputText: string): GeminiOutput {
  const sentences = splitSentences(inputText);
  const requirements: GeminiOutput["requirements"] = sentences
    .slice(0, 5)
    .map((sentence, idx) => {
      const hasVague = VAGUE_PATTERNS.some((p) => p.pattern.test(sentence));
      const shortTitle =
        sentence.split(/\s+/).slice(0, 6).join(" ").replace(/[.,!?;:]+$/, "") +
        (sentence.split(/\s+/).length > 6 ? "…" : "");

      return {
        id: `req-${idx + 1}`,
        title: shortTitle,
        description: sentence,
        status: hasVague ? "Unclear" : "Confirmed",
        category: hasVague ? "Scope" : "Core Flow",
        sourcePhrase: sentence,
        rationale: hasVague
          ? "Detected tentative or subjective wording in demo heuristic scan."
          : "Extracted directly from the submitted client description (demo mode).",
      };
    });

  if (!/auth|login|sign[- ]?in|account|role|permission/i.test(inputText)) {
    requirements.push({
      id: `req-${requirements.length + 1}`,
      title: "Authentication & access roles",
      description: "Define whether users need accounts, logins, or role permissions.",
      status: "Missing",
      category: "Auth",
      sourcePhrase: null,
      rationale: "No login, account, or permission model was mentioned in the input.",
    });
  }

  if (!/budget|\$|cost|price|timeline|deadline|week|month|date/i.test(inputText)) {
    requirements.push({
      id: `req-${requirements.length + 1}`,
      title: "Budget & delivery deadline",
      description: "Establish target budget range and launch date.",
      status: "Missing",
      category: "Planning",
      sourcePhrase: null,
      rationale: "No explicit timeline date or budget range was found.",
    });
  }

  const vaguePhrases: VaguePhrase[] = [];
  for (const rule of VAGUE_PATTERNS) {
    const match = inputText.match(rule.pattern);
    if (match?.[0]) {
      vaguePhrases.push({
        id: `vp-${vaguePhrases.length + 1}`,
        phrase: match[0],
        issue: rule.issue,
        suggestedClarification: rule.suggestion,
      });
    }
  }

  const unansweredDecisions: UnansweredDecision[] = [
    {
      id: "dec-1",
      topic: "MVP scope boundary (must-have vs. Phase 2)",
      whyItMatters: "Prevents building low-value features before validating the core flow.",
      impact: "High",
    },
    {
      id: "dec-2",
      topic: "Target launch date & budget band",
      whyItMatters: "Determines feasible architecture and third-party services.",
      impact: "High",
    },
    {
      id: "dec-3",
      topic: "Platform & integrations",
      whyItMatters: "Clarifies web vs. mobile apps and required external APIs.",
      impact: "Medium",
    },
  ];

  const clientQuestions: ClientQuestion[] = [
    {
      id: "q-1",
      question: "What are the 3 non-negotiable user flows needed for your first launch?",
      priority: "P0",
      reason: "Establishes a strict MVP boundary.",
      linkedItem: "Scope",
    },
    {
      id: "q-2",
      question: "What is your target launch date and approximate budget range?",
      priority: "P0",
      reason: "Aligns engineering effort and hosting choices.",
      linkedItem: "Planning",
    },
    {
      id: "q-3",
      question: "Do users need accounts/roles, and are there external tools this must integrate with?",
      priority: "P1",
      reason: "Identifies auth and integration work early.",
      linkedItem: "Auth & Integrations",
    },
    {
      id: "q-4",
      question: "Can you share 2–3 reference products that capture the feel and quality bar you expect?",
      priority: "P2",
      reason: "Replaces subjective adjectives with clear design direction.",
      linkedItem: "UX",
    },
  ];

  return {
    requirements,
    vaguePhrases,
    unansweredDecisions,
    projectBrief: {
      title: "Client Project Discovery Draft (Demo Mode)",
      summary:
        sentences[0] ??
        "Initial requirement summary generated locally via deterministic demo heuristics.",
      goals: [
        "Turn raw client input into an actionable, agreed MVP scope.",
        "Confirm missing decisions before engineering starts.",
      ],
      targetUsers: ["Primary end users (to be confirmed with client)"],
      scopeIn: requirements
        .filter((r) => r.status !== "Missing")
        .slice(0, 4)
        .map((r) => r.title),
      scopeOut: ["Unconfirmed Phase 2 features and optional integrations"],
      constraints: [
        "Generated via deterministic demo heuristics — configure GEMINI_API_KEY for live AI analysis.",
      ],
      timelineAndBudget:
        "Not explicitly confirmed in the submitted text; clarify with client before quoting.",
    },
    deliverables: [
      {
        id: "del-1",
        item: "Confirmed MVP scope & user flow doc",
        description: "Signed-off requirements and Phase 1 / Phase 2 split.",
        linkedRequirementIds: requirements.slice(0, 2).map((r) => r.id),
      },
      {
        id: "del-2",
        item: "Core responsive UI prototype",
        description: "Clickable screens covering the primary workflow.",
        linkedRequirementIds: ["req-1"],
      },
      {
        id: "del-3",
        item: "Production build & handoff checklist",
        description: "Tested deployment with agreed metrics and documentation.",
        linkedRequirementIds: [],
      },
    ],
    clientQuestions,
  };
}

export function buildDemoAnalysis(
  inputText: string,
  notice: string
): AnalysisResult {
  const trimmed = inputText.trim();
  const matchedSample = SAMPLE_BRIEFS.find(
    (sample) => sample.text.trim().toLowerCase() === trimmed.toLowerCase()
  );

  const rawOutput: GeminiOutput = matchedSample
    ? matchedSample.demoOutput
    : buildHeuristicOutput(trimmed);

  const { requirements, stats } = groundAnalysisRequirements(
    trimmed,
    rawOutput.requirements
  );

  return {
    meta: {
      mode: "demo",
      model: "deterministic-demo",
      notice,
      analyzedAt: new Date().toISOString(),
      groundingStats: stats,
    },
    inputText: trimmed,
    requirements,
    vaguePhrases: rawOutput.vaguePhrases,
    unansweredDecisions: rawOutput.unansweredDecisions,
    projectBrief: rawOutput.projectBrief,
    deliverables: rawOutput.deliverables.map((d) => ({
      ...d,
      done: false,
    })),
    clientQuestions: rawOutput.clientQuestions,
  };
}
