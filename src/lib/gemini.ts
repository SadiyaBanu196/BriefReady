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
export const DEFAULT_GEMINI_TIMEOUT_MS = 20_000;

export function getGeminiTimeoutMs(): number {
  const raw = Number(process.env.GEMINI_TIMEOUT_MS);
  return Number.isFinite(raw) && raw >= 50 ? raw : DEFAULT_GEMINI_TIMEOUT_MS;
}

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

function getErrorStatus(error: unknown): number {
  if (!error || typeof error !== "object") return NaN;
  if ("status" in error) {
    return Number((error as { status?: unknown }).status);
  }
  if ("statusCode" in error) {
    return Number((error as { statusCode?: unknown }).statusCode);
  }
  return NaN;
}

function getErrorCode(error: unknown): string {
  if (!error || typeof error !== "object" || !("code" in error)) return "";
  return String((error as { code?: unknown }).code ?? "");
}

function getErrorMessage(error: unknown): string {
  if (!error) return "";
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return "";
  }
}

export function isQuotaError(error: unknown): boolean {
  if (!error) return false;
  if (getErrorStatus(error) === 429) return true;
  return /429|RESOURCE_EXHAUSTED|quota|rate limit|too many requests/i.test(
    getErrorMessage(error)
  );
}

export function isUnavailableError(error: unknown): boolean {
  if (!error) return false;
  if (getErrorStatus(error) === 503) return true;
  return /503|UNAVAILABLE|high demand|overloaded|service unavailable|capacity/i.test(
    getErrorMessage(error)
  );
}

export function isTimeoutError(error: unknown): boolean {
  if (!error) return false;
  const status = getErrorStatus(error);
  if (status === 408 || status === 504) return true;

  if (error instanceof Error) {
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError" ||
      error.name === "APIConnectionTimeoutError"
    ) {
      return true;
    }
  }

  const code = getErrorCode(error);
  if (
    /^(ETIMEDOUT|ESOCKETTIMEDOUT|UND_ERR_CONNECT_TIMEOUT|UND_ERR_HEADERS_TIMEOUT|ABORT_ERR)$/i.test(
      code
    )
  ) {
    return true;
  }

  return /timeout|timed out|deadline_exceeded|deadline exceeded|504|408|aborted/i.test(
    getErrorMessage(error)
  );
}

export function isAuthError(error: unknown): boolean {
  if (!error) return false;
  const status = getErrorStatus(error);
  if (status === 401 || status === 403) return true;
  return /API_KEY_INVALID|invalid api key|unauthorized|permission_denied/i.test(
    getErrorMessage(error)
  );
}

export function isInvalidModelError(error: unknown): boolean {
  if (!error) return false;
  const status = getErrorStatus(error);
  if (status === 404) return true;
  if (status === 400) {
    return /model|not found|unknown/i.test(getErrorMessage(error));
  }
  return false;
}

export function isTransientServerError(error: unknown): boolean {
  if (!error) return false;
  const status = getErrorStatus(error);
  if (status >= 500 && status <= 599) return true;

  const code = getErrorCode(error);
  if (
    /^(ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|EPIPE)$/i.test(code)
  ) {
    return true;
  }

  return /500|502|504|INTERNAL|BAD_GATEWAY|GATEWAY_TIMEOUT|SERVER_ERROR|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|fetch failed|network error|socket hang up|temporarily/i.test(
    getErrorMessage(error)
  );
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
    abortSignal?: AbortSignal;
  }): Promise<string>;
}

function createDefaultClient(
  apiKey: string,
  timeoutMs: number
): GeminiClientLike {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      retryOptions: { attempts: 1 },
    },
  });

  return {
    async generateJson({
      model,
      systemInstruction,
      prompt,
      jsonSchema,
      abortSignal,
    }) {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.2,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
          abortSignal,
        },
      });

      return response.text ?? "";
    },
  };
}

async function runWithTimeout<T>(
  work: (abortSignal: AbortSignal) => Promise<T>,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("Gemini request timed out.");
      err.name = "TimeoutError";
      controller.abort(err);
      reject(err);
    }, timeoutMs);
  });

  try {
    return await Promise.race([work(controller.signal), timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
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
    timeoutMs?: number;
    disableModelFallback?: boolean;
  }
): Promise<AnalysisResult> {
  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY?.trim();
  const model = options?.model ?? getConfiguredModel();
  const timeoutMs = options?.timeoutMs ?? getGeminiTimeoutMs();

  if (!apiKey && !options?.client) {
    throw new GeminiAnalysisError(
      "MISSING_API_KEY",
      "GEMINI_API_KEY is not configured on the server. Add a free Google AI Studio key to .env.local (or Vercel environment variables) to enable live Gemini analysis.",
      503
    );
  }

  const client = options?.client ?? createDefaultClient(apiKey!, timeoutMs);
  const jsonSchema = buildJsonSchema();
  const prompt = `Client project description:\n"""\n${inputText}\n"""`;

  const candidateModels = [model];
  if (!options?.disableModelFallback) {
    const fallbackModel = getFallbackModel(model);
    if (fallbackModel) {
      candidateModels.push(fallbackModel);
    }
  }

  let rawText = "";
  let activeModel = model;
  let lastError: unknown;

  for (let i = 0; i < candidateModels.length; i++) {
    activeModel = candidateModels[i];
    try {
      rawText = await runWithTimeout(
        (abortSignal) =>
          client.generateJson({
            model: activeModel,
            systemInstruction: SYSTEM_PROMPT,
            prompt,
            jsonSchema,
            abortSignal,
          }),
        timeoutMs
      );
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

      if (isAuthError(error)) {
        throw new GeminiAnalysisError(
          "PROVIDER_AUTH_ERROR",
          "Gemini API authentication failed. Verify your server-side GEMINI_API_KEY configuration.",
          502
        );
      }

      if (isInvalidModelError(error)) {
        throw new GeminiAnalysisError(
          "INVALID_MODEL",
          `The configured Gemini model "${activeModel}" was rejected. Check GEMINI_MODEL.`,
          400
        );
      }

      const hasNextFallback = i < candidateModels.length - 1;
      if (
        (isUnavailableError(error) ||
          isTimeoutError(error) ||
          isTransientServerError(error)) &&
        hasNextFallback
      ) {
        continue;
      }

      if (isUnavailableError(error)) {
        throw new GeminiAnalysisError(
          "MODEL_UNAVAILABLE",
          "Gemini models are temporarily experiencing high demand. Please retry in a moment, or preview using Demo Mode.",
          503
        );
      }

      if (isTimeoutError(error)) {
        throw new GeminiAnalysisError(
          "UPSTREAM_ERROR",
          "The Gemini API timed out while analyzing this brief. Please retry in a moment, or preview using Demo Mode.",
          504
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
