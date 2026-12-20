import { z } from "zod";

export const MIN_INPUT_CHARS = 20;
export const MAX_INPUT_CHARS = 12000;

export const RequirementStatusSchema = z.enum([
  "Confirmed",
  "Unclear",
  "Missing",
]);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const ImpactLevelSchema = z.enum(["High", "Medium", "Low"]);
export type ImpactLevel = z.infer<typeof ImpactLevelSchema>;

export const QuestionPrioritySchema = z.enum(["P0", "P1", "P2"]);
export type QuestionPriority = z.infer<typeof QuestionPrioritySchema>;

export const AnalyzeRequestSchema = z.object({
  inputText: z
    .string()
    .transform((value) => value.trim())
    .pipe(
      z
        .string()
        .min(
          MIN_INPUT_CHARS,
          `Please enter at least ${MIN_INPUT_CHARS} characters describing the project.`
        )
        .max(
          MAX_INPUT_CHARS,
          `Please keep the project description under ${MAX_INPUT_CHARS.toLocaleString()} characters.`
        )
    ),
  allowDemoFallback: z.boolean().optional().default(true),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const GeminiRequirementSchema = z.object({
  id: z.string().min(1).describe("Short unique ID such as req-1"),
  title: z.string().min(1).describe("Concise requirement name"),
  description: z.string().min(1).describe("Clear statement of what is needed"),
  status: RequirementStatusSchema.describe(
    "Confirmed if clearly stated; Unclear if implied/vague; Missing if critical and absent"
  ),
  category: z
    .string()
    .min(1)
    .describe("Short area label such as Core Flow, Auth, Payments, UX, Integrations, Data"),
  sourcePhrase: z
    .string()
    .nullable()
    .describe("Exact verbatim substring copied from the client input, or null if Missing"),
  rationale: z
    .string()
    .min(1)
    .describe("Brief explanation of why this status was assigned"),
});

export const VaguePhraseSchema = z.object({
  id: z.string().min(1),
  phrase: z.string().min(1).describe("Exact vague wording from the client text"),
  issue: z.string().min(1).describe("Why this wording creates scope or delivery risk"),
  suggestedClarification: z
    .string()
    .min(1)
    .describe("A concrete replacement statement or measurable target"),
});
export type VaguePhrase = z.infer<typeof VaguePhraseSchema>;

export const UnansweredDecisionSchema = z.object({
  id: z.string().min(1),
  topic: z.string().min(1),
  whyItMatters: z.string().min(1),
  impact: ImpactLevelSchema,
});
export type UnansweredDecision = z.infer<typeof UnansweredDecisionSchema>;

export const ProjectBriefSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  goals: z.array(z.string().min(1)),
  targetUsers: z.array(z.string().min(1)),
  scopeIn: z.array(z.string().min(1)),
  scopeOut: z.array(z.string().min(1)),
  constraints: z.array(z.string().min(1)),
  timelineAndBudget: z.string().min(1),
});
export type ProjectBrief = z.infer<typeof ProjectBriefSchema>;

export const GeminiDeliverableSchema = z.object({
  id: z.string().min(1),
  item: z.string().min(1),
  description: z.string().min(1),
  linkedRequirementIds: z.array(z.string()),
});

export const ClientQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  priority: QuestionPrioritySchema,
  reason: z.string().min(1),
  linkedItem: z.string().min(1),
});
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;

export const GeminiOutputSchema = z.object({
  requirements: z.array(GeminiRequirementSchema).min(1),
  vaguePhrases: z.array(VaguePhraseSchema),
  unansweredDecisions: z.array(UnansweredDecisionSchema),
  projectBrief: ProjectBriefSchema,
  deliverables: z.array(GeminiDeliverableSchema).min(1),
  clientQuestions: z.array(ClientQuestionSchema).min(1),
});
export type GeminiOutput = z.infer<typeof GeminiOutputSchema>;

export const RequirementSchema = GeminiRequirementSchema.extend({
  sourceVerified: z.boolean(),
});
export type Requirement = z.infer<typeof RequirementSchema>;

export const DeliverableItemSchema = GeminiDeliverableSchema.extend({
  done: z.boolean(),
});
export type DeliverableItem = z.infer<typeof DeliverableItemSchema>;

export const GroundingStatsSchema = z.object({
  totalWithSource: z.number().int().nonnegative(),
  verified: z.number().int().nonnegative(),
  unverified: z.number().int().nonnegative(),
});
export type GroundingStats = z.infer<typeof GroundingStatsSchema>;

export const AnalysisMetaSchema = z.object({
  mode: z.enum(["gemini", "demo"]),
  model: z.string().min(1),
  notice: z.string().optional(),
  analyzedAt: z.string().min(1),
  groundingStats: GroundingStatsSchema,
});
export type AnalysisMeta = z.infer<typeof AnalysisMetaSchema>;

export const AnalysisResultSchema = z.object({
  meta: AnalysisMetaSchema,
  inputText: z.string().min(1),
  requirements: z.array(RequirementSchema),
  vaguePhrases: z.array(VaguePhraseSchema),
  unansweredDecisions: z.array(UnansweredDecisionSchema),
  projectBrief: ProjectBriefSchema,
  deliverables: z.array(DeliverableItemSchema),
  clientQuestions: z.array(ClientQuestionSchema),
});
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

export interface ReadinessStats {
  total: number;
  confirmed: number;
  unclear: number;
  missing: number;
  scorePercent: number;
}
