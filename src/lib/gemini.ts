import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { groundAnalysisRequirements } from "@/lib/grounding";
import {
  GeminiOutputSchema,
  type AnalysisResult,
  type GeminiOutput,
} from "@/lib/schema";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash";

export function getConfiguredModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured && configured.length > 0
    ? configured
    : DEFAULT_GEMINI_MODEL;
}

export function getFallbackModel(primaryModel: string): string | null {
  const configured = process.env.GEMINI_FALLBACK_MODEL?.trim();
  if (configured !== undefined) {
    return configured.length > 0 && configured !== primaryModel
      ? configured
      : null;
  }
  return primaryModel === DEFAULT_GEMINI_MODEL ? DEFAULT_FALLBACK_MODEL : null;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 0);
}

export type GeminiErrorCode =
  | "MISSING_API_KEY"
  | "QUOTA_EXHAUSTED"
  | "MODEL_UNAVAILABLE"
  | "PROVIDER_AUTH_ERROR"
  | "INVALID_MODEL"
  | "INVALID_OUTPUT"
  | "UPSTREAM_ERROR";

export class GeminiAnalysisError extends Error {
  readonly code: GeminiErrorCode;
  readonly httpStatus: number;

  constructor(code: GeminiErrorCode, message: string, httpStatus: number) {
    super(message);
    this.name = "GeminiAnalysisError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export function isQuotaError(error: unknown): boolean {
  if (!error) return false;
  const status =
    typeof error === "object" && "status" in error
      ? Number((error as { status?: unknown }).status)
      : NaN;
  if (status === 429) return true;

  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : JSON.stringify(error);

  return /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(message);
}

export function isUnavailableError(error: unknown): boolean {
  if (!error) return false;
  const status =
    typeof error === "object" && "status" in error
      ? Number((error as { status?: unknown }).status)
      : NaN;
  if (status === 503) return true;

  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : JSON.stringify(error);

  return /503|UNAVAILABLE|high demand|overloaded/i.test(message);
}

export const SYSTEM_PROMPT = [
  "You are BRIEFREADY, an expert senior product manager and solutions architect.",
  "Analyze the user's raw, often vague client project description and extract a structured discovery brief.",
  "Strict grounding rules:",
  "- For every requirement with status 'Confirmed' or 'Unclear', copy sourcePhrase EXACTLY verbatim from the client text (no paraphrasing, no invented words).",
  "- For requirements that are genuinely absent and critical, set status to 'Missing' and sourcePhrase to null.",
  "- Identify concrete vague phrases directly quoted from the client text, explain the risk, and propose measurable clarifications.",
  "- Surface unanswered high-impact product, technical, payment, auth, compliance, timeline, or budget decisions.",
  "- Write a crisp, practical Project Brief (do not invent budgets, timelines, or technologies not stated by the client).",
  "- Generate an actionable deliverables checklist linked to requirement IDs.",
  "- Write prioritized client discovery questions (P0 = blocks scope/quote, P1 = important before build, P2 = polish/phase 2).",
  "- Output ONLY valid JSON conforming strictly to the requested schema.",
].join("\n");

export interface GeminiClientLike {
  generateJson(params: {
    model: string;
    systemInstruction: string;
    prompt: string;
    jsonSchema: Record<string, unknown>;
  }): Promise<string>;
}

function createDefaultClient(apiKey: string): GeminiClientLike {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generateJson({ model, systemInstruction, prompt, jsonSchema }) {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.2,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
        },
      });

      return response.text ?? "";
    },
  };
}

function buildJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(GeminiOutputSchema) as Record<string, unknown>;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

export function finalizeLiveAnalysis(
  inputText: string,
  model: string,
  rawText: string
): AnalysisResult {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonFences(rawText));
  } catch {
    throw new GeminiAnalysisError(
      "INVALID_OUTPUT",
      "The AI provider returned malformed JSON. Please retry the analysis.",
      502
    );
  }

  const validated = GeminiOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new GeminiAnalysisError(
      "INVALID_OUTPUT",
      "The AI provider returned an incomplete response that failed validation. Please retry the analysis.",
      502
    );
  }

  const data: GeminiOutput = validated.data;
  const { requirements, stats } = groundAnalysisRequirements(
    inputText,
    data.requirements
  );

  return {
    meta: {
      mode: "gemini",
      model,
      analyzedAt: new Date().toISOString(),
      groundingStats: stats,
    },
    inputText,
    requirements,
    vaguePhrases: data.vaguePhrases,
    unansweredDecisions: data.unansweredDecisions,
    projectBrief: data.projectBrief,
    deliverables: data.deliverables.map((d) => ({
      ...d,
      done: false,
    })),
    clientQuestions: data.clientQuestions,
  };
}

export async function analyzeWithGemini(
  inputText: string,
  options?: {
    apiKey?: string;
    model?: string;
    client?: GeminiClientLike;
  }
): Promise<AnalysisResult> {
  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY?.trim();
  const model = options?.model ?? getConfiguredModel();

  if (!apiKey && !options?.client) {
    throw new GeminiAnalysisError(
      "MISSING_API_KEY",
      "GEMINI_API_KEY is not configured on the server. Add a free Google AI Studio key to .env.local (or Vercel environment variables) to enable live Gemini analysis.",
      503
    );
  }

  const client = options?.client ?? createDefaultClient(apiKey!);
  const jsonSchema = buildJsonSchema();
  const prompt = `Client project description:\n"""\n${inputText}\n"""`;

  const candidateModels = [model];
  const fallbackModel = getFallbackModel(model);
  if (fallbackModel) {
    candidateModels.push(fallbackModel);
  }

  let rawText = "";
  let activeModel = model;
  let lastError: unknown;

  for (let i = 0; i < candidateModels.length; i++) {
    activeModel = candidateModels[i];
    try {
      rawText = await client.generateJson({
        model: activeModel,
        systemInstruction: SYSTEM_PROMPT,
        prompt,
        jsonSchema,
      });
      lastError = undefined;
      break;
    } catch (error) {
      lastError = error;
      if (isQuotaError(error)) {
        throw new GeminiAnalysisError(
          "QUOTA_EXHAUSTED",
          "The free-tier Gemini API rate limit or daily quota has been reached. Please wait a moment and try again, or switch to clearly labeled Demo Mode.",
          429
        );
      }

      const hasNextFallback = i < candidateModels.length - 1;
      if (isUnavailableError(error) && hasNextFallback) {
        continue;
      }

      if (isUnavailableError(error)) {
        throw new GeminiAnalysisError(
          "MODEL_UNAVAILABLE",
          "Gemini models are temporarily experiencing high demand. Please retry in a moment, or preview using Demo Mode.",
          503
        );
      }

      throw new GeminiAnalysisError(
        "UPSTREAM_ERROR",
        "Could not reach the Gemini API right now. Please try again in a moment, or preview using Demo Mode.",
        502
      );
    }
  }

  if (lastError) {
    throw new GeminiAnalysisError(
      "UPSTREAM_ERROR",
      "Could not reach the Gemini API right now. Please try again in a moment, or preview using Demo Mode.",
      502
    );
  }

  return finalizeLiveAnalysis(inputText, activeModel, rawText);
}
