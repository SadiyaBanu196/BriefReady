import type {
  AnalysisResult,
  ClientQuestion,
  DeliverableItem,
  ProjectBrief,
  Requirement,
  UnansweredDecision,
  VaguePhrase,
} from "@/lib/schema";

function formatBullets(items: string[], emptyText = "None specified yet"): string {
  if (items.length === 0) return `- ${emptyText}`;
  return items.map((item) => `- ${item}`).join("\n");
}

export function formatBriefAsMarkdown(brief: ProjectBrief): string {
  return [
    `# ${brief.title}`,
    "",
    brief.summary,
    "",
    "## Goals",
    formatBullets(brief.goals),
    "",
    "## Target Users",
    formatBullets(brief.targetUsers),
    "",
    "## In Scope",
    formatBullets(brief.scopeIn),
    "",
    "## Out of Scope / Not Confirmed",
    formatBullets(brief.scopeOut),
    "",
    "## Constraints & Assumptions",
    formatBullets(brief.constraints),
    "",
    "## Timeline & Budget",
    brief.timelineAndBudget || "Not specified yet.",
  ].join("\n");
}

export function formatRequirementsAsMarkdown(
  requirements: Requirement[]
): string {
  if (requirements.length === 0) return "No requirements extracted.";
  return requirements
    .map((req) => {
      const quoteLine = req.sourcePhrase
        ? req.sourceVerified
          ? `  - Source phrase: "${req.sourcePhrase}"`
          : `  - Unverified source quote: "${req.sourcePhrase}"`
        : "  - Source phrase: None (missing from client input)";
      return [
        `- **[${req.status}] ${req.title}** (${req.category})`,
        `  - ${req.description}`,
        quoteLine,
        `  - Why: ${req.rationale}`,
      ].join("\n");
    })
    .join("\n");
}

export function formatAmbiguitiesAsMarkdown(
  vaguePhrases: VaguePhrase[],
  unansweredDecisions: UnansweredDecision[]
): string {
  const vagueSection =
    vaguePhrases.length === 0
      ? "- No vague phrases flagged."
      : vaguePhrases
          .map(
            (v) =>
              `- **"${v.phrase}"** — ${v.issue}\n  - Clarify as: ${v.suggestedClarification}`
          )
          .join("\n");

  const decisionSection =
    unansweredDecisions.length === 0
      ? "- No open decisions flagged."
      : unansweredDecisions
          .map(
            (d) =>
              `- **[${d.impact} Impact] ${d.topic}** — ${d.whyItMatters}`
          )
          .join("\n");

  return [
    "## Vague Wording Flagged",
    vagueSection,
    "",
    "## Unanswered Decisions",
    decisionSection,
  ].join("\n");
}

export function formatDeliverablesAsMarkdown(
  deliverables: DeliverableItem[]
): string {
  if (deliverables.length === 0) return "- No deliverables added yet.";
  return deliverables
    .map((item) => {
      const box = item.done ? "x" : " ";
      const details = item.description ? ` — ${item.description}` : "";
      return `- [${box}] **${item.item}**${details}`;
    })
    .join("\n");
}

export function formatQuestionsAsMarkdown(
  questions: ClientQuestion[]
): string {
  if (questions.length === 0) return "No client questions added yet.";
  const order = { P0: 0, P1: 1, P2: 2 };
  const sorted = [...questions].sort(
    (a, b) => order[a.priority] - order[b.priority]
  );
  return sorted
    .map(
      (q, index) =>
        `${index + 1}. **[${q.priority}]** ${q.question}\n   - Why: ${q.reason} _(relates to: ${q.linkedItem})_`
    )
    .join("\n");
}

export function buildMarkdownFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

  return `${slug || "briefready-brief"}.md`;
}

export function formatAnalysisAsMarkdown(result: AnalysisResult): string {
  const headerNote =
    result.meta.mode === "demo"
      ? `> Mode: DEMO MODE (${result.meta.notice ?? "Not live AI analysis."})`
      : `> Mode: Live Gemini AI (${result.meta.model})`;

  return [
    formatBriefAsMarkdown(result.projectBrief),
    "",
    headerNote,
    "",
    "## Extracted Requirements",
    formatRequirementsAsMarkdown(result.requirements),
    "",
    formatAmbiguitiesAsMarkdown(
      result.vaguePhrases,
      result.unansweredDecisions
    ),
    "",
    "## Deliverables Checklist",
    formatDeliverablesAsMarkdown(result.deliverables),
    "",
    "## Prioritized Client Questions",
    formatQuestionsAsMarkdown(result.clientQuestions),
  ].join("\n");
}
