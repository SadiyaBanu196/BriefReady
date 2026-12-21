import {
  GeminiAnalysisError,
  SYSTEM_PROMPT,
  analyzeWithGemini,
  finalizeLiveAnalysis,
  getConfiguredModel,
  isQuotaError,
  isTimeoutError,
  isTransientServerError,
  isUnavailableError,
} from "@/lib/gemini";
import type { AnalysisResult } from "@/lib/schema";

export type AIProviderType = "gemini" | "openai-compatible";

export const DEFAULT_OPENAI_TIMEOUT_MS = 20_000;

export interface OpenAICompatibleConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

const OPENAI_JSON_STRUCTURE_HINT = [
  "Return ONLY a valid JSON object matching this exact top-level structure:",
  "{",
  '  "requirements": [{ "id": "req-1", "title": "...", "description": "...", "status": "Confirmed" | "Unclear" | "Missing", "category": "...", "sourcePhrase": "exact substring or null", "rationale": "..." }],',
  '  "vaguePhrases": [{ "id": "vp-1", "phrase": "...", "issue": "...", "suggestedClarification": "..." }],',
  '  "unansweredDecisions": [{ "id": "dec-1", "topic": "...", "whyItMatters": "...", "impact": "High" | "Medium" | "Low" }],',
  '  "projectBrief": { "title": "...", "summary": "...", "goals": ["..."], "targetUsers": ["..."], "scopeIn": ["..."], "scopeOut": ["..."], "constraints": ["..."], "timelineAndBudget": "..." },',
  '  "deliverables": [{ "id": "del-1", "item": "...", "description": "...", "linkedRequirementIds": ["req-1"] }],',
  '  "clientQuestions": [{ "id": "q-1", "question": "...", "priority": "P0" | "P1" | "P2", "reason": "...", "linkedItem": "..." }]',
  "}",
].join("\n");

/** Resolves the primary AI provider from server-side environment variables.
 * Gemini remains primary unless AI_PROVIDER explicitly selects OpenAI-compatible,
 * or Gemini is unconfigured while OpenAI-compatible credentials are present.
 */
export function getConfiguredProvider(): AIProviderType {
  const raw = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (raw === "openai-compatible" || raw === "openai") {
    return "openai-compatible";
  }
  if (raw === "gemini") {
    return "gemini";
  }
  if (isProviderConfigured("gemini")) {
    return "gemini";
  }
  return getProviderBaseUrl().length > 0 ? "openai-compatible" : "gemini";
}

/** Returns the normalized OpenAI-compatible base URL (without trailing slash). */
export function getProviderBaseUrl(): string {
  return process.env.AI_BASE_URL?.trim().replace(/\/+$/, "") ?? "";
}

/** Resolves the server-side API key for the specified provider. */
export function getProviderApiKey(
  provider: AIProviderType = getConfiguredProvider()
): string | undefined {
  if (provider === "gemini") {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey && geminiKey.length > 0) {
      return geminiKey;
    }
    if (!getProviderBaseUrl()) {
      const genericKey = process.env.AI_API_KEY?.trim();
      return genericKey && genericKey.length > 0 ? genericKey : undefined;
    }
    return undefined;
  }

  const genericKey = process.env.AI_API_KEY?.trim();
  return genericKey && genericKey.length > 0 ? genericKey : undefined;
}

/** Resolves the model ID for the specified provider. */
export function getActiveModelName(
  provider: AIProviderType = getConfiguredProvider()
): string {
  if (provider === "gemini") {
    return getConfiguredModel();
  }
  return process.env.AI_MODEL?.trim() || "";
}

/** Returns true when the given provider has all required server-side config. */
export function isProviderConfigured(provider: AIProviderType): boolean {
  const hasKey = Boolean(getProviderApiKey(provider));
  if (provider === "gemini") {
    return hasKey;
  }
  return Boolean(
    hasKey &&
      /^https?:\/\//i.test(getProviderBaseUrl()) &&
      getActiveModelName("openai-compatible")
  );
}

/** Resolves an optional third/final OpenAI-compatible fallback provider configuration. */
export function getFinalFallbackConfig(): OpenAICompatibleConfig | null {
  const baseUrl =
    process.env.AI_FALLBACK_BASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const apiKey = process.env.AI_FALLBACK_API_KEY?.trim() ?? "";
  const model = process.env.AI_FALLBACK_MODEL?.trim() ?? "";

  if (!apiKey || !model || !/^https?:\/\//i.test(baseUrl)) {
    return null;
  }

  return { baseUrl, apiKey, model };
}

/** Returns true when at least one configured AI provider is ready. */
export function isAIConfigured(): boolean {
  const primary = getConfiguredProvider();
  return (
    isProviderConfigured(primary) ||
    getBackupProvider(primary) !== null ||
    getFinalFallbackConfig() !== null
  );
}

/** Returns the configured backup provider if its credentials are also present. */
export function getBackupProvider(
  primary: AIProviderType = getConfiguredProvider()
): AIProviderType | null {
  const candidate: AIProviderType =
    primary === "gemini" ? "openai-compatible" : "gemini";
  return isProviderConfigured(candidate) ? candidate : null;
}

function extractAssistantText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return "";
  const message = (choices[0] as { message?: unknown })?.message;
  if (!message || typeof message !== "object") return "";
  const content = (message as { content?: unknown }).content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === "object" && "text" in part
          ? String((part as { text?: unknown }).text ?? "")
          : ""
      )
      .join("");
  }
  return "";
}

async function readSafeErrorDetail(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.slice(0, 400);
  } catch {
    return "";
  }
}

function getOpenAITimeoutMs(): number {
  const raw = Number(process.env.AI_TIMEOUT_MS);
  return Number.isFinite(raw) && raw >= 50 ? raw : DEFAULT_OPENAI_TIMEOUT_MS;
}

function isReasoningModel(model: string): boolean {
  return /(^|\/)(gpt-oss|o1|o3|o4|gpt-5|deepseek-r1|qwq)/i.test(model);
}

/**
 * Analyzes a client brief using an OpenAI-compatible `/chat/completions` endpoint
 * and applies the same Zod validation and verbatim source-phrase grounding as Gemini.
 */
export async function analyzeWithOpenAICompatible(
  inputText: string,
  options?: {
    apiKey?: string;
    baseUrl?: string;
    model?: string;
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  }
): Promise<AnalysisResult> {
  const apiKey = options?.apiKey ?? getProviderApiKey("openai-compatible");
  const baseUrl = (options?.baseUrl ?? getProviderBaseUrl()).replace(
    /\/+$/,
    ""
  );
  const model = options?.model ?? getActiveModelName("openai-compatible");
  const timeoutMs = options?.timeoutMs ?? getOpenAITimeoutMs();

  if (!apiKey) {
    throw new GeminiAnalysisError(
      "MISSING_API_KEY",
      "AI_API_KEY is not configured on the server for the OpenAI-compatible provider.",
      503
    );
  }

  if (!/^https?:\/\//i.test(baseUrl)) {
    throw new GeminiAnalysisError(
      "UPSTREAM_ERROR",
      "AI_BASE_URL must be a valid http(s) URL for the OpenAI-compatible provider.",
      502
    );
  }

  if (!model) {
    throw new GeminiAnalysisError(
      "INVALID_MODEL",
      "AI_MODEL is not configured for the OpenAI-compatible provider.",
      400
    );
  }

  const fetchImpl = options?.fetchFn ?? fetch;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let response: Response;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("OpenAI-compatible provider request timed out.");
      err.name = "TimeoutError";
      controller.abort(err);
      reject(err);
    }, timeoutMs);
  });

  try {
    response = await Promise.race([
      fetchImpl(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 4096,
          ...(isReasoningModel(model) ? { reasoning_effort: "low" } : {}),
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `${SYSTEM_PROMPT}\n\n${OPENAI_JSON_STRUCTURE_HINT}`,
            },
            {
              role: "user",
              content: `Client project description:\n"""\n${inputText}\n"""`,
            },
          ],
        }),
        signal: controller.signal,
      }),
      timeoutPromise,
    ]);
  } catch (error) {
    if (isTimeoutError(error)) {
      throw new GeminiAnalysisError(
        "UPSTREAM_ERROR",
        "The backup AI provider timed out. Please try again in a moment, or preview using Demo Mode.",
        504
      );
    }
    throw new GeminiAnalysisError(
      "UPSTREAM_ERROR",
      "Could not reach the configured AI provider right now. Please try again in a moment, or preview using Demo Mode.",
      502
    );
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }

  if (!response.ok) {
    const detail = await readSafeErrorDetail(response);

    if (response.status === 429 || isQuotaError(detail)) {
      throw new GeminiAnalysisError(
        "QUOTA_EXHAUSTED",
        "The AI provider rate limit or quota has been reached. Please wait a moment and try again, or switch to clearly labeled Demo Mode.",
        429
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new GeminiAnalysisError(
        "PROVIDER_AUTH_ERROR",
        "AI provider authentication failed. Verify your server-side API key configuration.",
        502
      );
    }

    if (
      response.status === 404 ||
      (response.status === 400 &&
        /model|not found|unknown model|invalid model/i.test(detail))
    ) {
      throw new GeminiAnalysisError(
        "INVALID_MODEL",
        `The configured model "${model}" was rejected by the AI provider. Check AI_MODEL.`,
        400
      );
    }

    if (response.status === 408 || response.status === 504 || isTimeoutError(detail)) {
      throw new GeminiAnalysisError(
        "UPSTREAM_ERROR",
        "The AI provider timed out. Please retry in a moment, or preview using Demo Mode.",
        504
      );
    }

    if (response.status === 503 || isUnavailableError(detail)) {
      throw new GeminiAnalysisError(
        "MODEL_UNAVAILABLE",
        "The AI provider is temporarily unavailable or experiencing high demand. Please retry in a moment, or preview using Demo Mode.",
        503
      );
    }

    throw new GeminiAnalysisError(
      "UPSTREAM_ERROR",
      "The configured AI provider returned an error. Please try again, or preview using Demo Mode.",
      502
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new GeminiAnalysisError(
      "INVALID_OUTPUT",
      "The AI provider returned malformed JSON. Please retry the analysis.",
      502
    );
  }

  const rawText = extractAssistantText(payload);
  if (!rawText) {
    throw new GeminiAnalysisError(
      "INVALID_OUTPUT",
      "The AI provider returned an empty response. Please retry the analysis.",
      502
    );
  }

  return finalizeLiveAnalysis(inputText, model, rawText);
}

function isFallbackEligibleError(error: unknown): boolean {
  if (error instanceof GeminiAnalysisError) {
    if (
      error.code === "PROVIDER_AUTH_ERROR" ||
      error.code === "INVALID_MODEL" ||
      error.code === "MISSING_API_KEY"
    ) {
      return false;
    }
    return (
      error.code === "QUOTA_EXHAUSTED" ||
      error.code === "MODEL_UNAVAILABLE" ||
      error.code === "UPSTREAM_ERROR" ||
      error.httpStatus === 429 ||
      error.httpStatus === 503 ||
      error.httpStatus === 504 ||
      error.httpStatus === 502 ||
      error.httpStatus === 500 ||
      error.httpStatus === 408
    );
  }

  return (
    isQuotaError(error) ||
    isUnavailableError(error) ||
    isTimeoutError(error) ||
    isTransientServerError(error)
  );
}

function buildAllProvidersFailedError(error: unknown): GeminiAnalysisError {
  if (error instanceof GeminiAnalysisError) {
    if (error.code === "QUOTA_EXHAUSTED") {
      return new GeminiAnalysisError(
        "QUOTA_EXHAUSTED",
        "All configured AI providers are temporarily busy or rate-limited. Please wait a moment and try again, or preview using Demo Mode.",
        429
      );
    }
    if (error.code === "MODEL_UNAVAILABLE") {
      return new GeminiAnalysisError(
        "MODEL_UNAVAILABLE",
        "All configured AI providers are temporarily unavailable. Please retry in a moment, or preview using Demo Mode.",
        503
      );
    }
    if (error.httpStatus === 504 || error.code === "UPSTREAM_ERROR") {
      return new GeminiAnalysisError(
        error.code,
        "All configured AI providers failed to respond in time or encountered a temporary error. Please try again in a moment, or preview using Demo Mode.",
        error.httpStatus >= 500 ? error.httpStatus : 502
      );
    }
    return new GeminiAnalysisError(
      error.code,
      "All configured AI providers could not complete the analysis right now. Please try again in a moment, or preview using Demo Mode.",
      error.httpStatus
    );
  }

  if (isQuotaError(error)) {
    return new GeminiAnalysisError(
      "QUOTA_EXHAUSTED",
      "All configured AI providers are temporarily busy or rate-limited. Please wait a moment and try again, or preview using Demo Mode.",
      429
    );
  }

  if (isUnavailableError(error)) {
    return new GeminiAnalysisError(
      "MODEL_UNAVAILABLE",
      "All configured AI providers are temporarily unavailable. Please retry in a moment, or preview using Demo Mode.",
      503
    );
  }

  if (isTimeoutError(error)) {
    return new GeminiAnalysisError(
      "UPSTREAM_ERROR",
      "All configured AI providers timed out while analyzing this brief. Please retry in a moment, or preview using Demo Mode.",
      504
    );
  }

  return new GeminiAnalysisError(
    "UPSTREAM_ERROR",
    "All configured AI providers are currently unavailable. Please try again in a moment, or preview using Demo Mode.",
    502
  );
}

/**
 * Routes analysis to the configured primary AI provider (Gemini by default),
 * immediately fails over on 429/503/timeout/transient server errors to the
 * configured backup provider, and tries one final configured fallback provider
 * if available before surfacing a clean, user-friendly error.
 */
export async function analyzeWithConfiguredProvider(
  inputText: string,
  options?: {
    runGemini?: typeof analyzeWithGemini;
    runOpenAICompatible?: typeof analyzeWithOpenAICompatible;
    fetchFn?: typeof fetch;
  }
): Promise<AnalysisResult> {
  const primary = getConfiguredProvider();
  const backup = getBackupProvider(primary);
  const rawFinalFallback = getFinalFallbackConfig();
  const finalFallback =
    rawFinalFallback &&
    !(
      (primary === "openai-compatible" || backup === "openai-compatible") &&
      rawFinalFallback.baseUrl === getProviderBaseUrl() &&
      rawFinalFallback.model === getActiveModelName("openai-compatible")
    )
      ? rawFinalFallback
      : null;

  const hasBackupTier = backup !== null || finalFallback !== null;
  const runGeminiFn = options?.runGemini ?? analyzeWithGemini;
  const runOpenAIFn = options?.runOpenAICompatible ?? analyzeWithOpenAICompatible;

  const runProvider = (provider: AIProviderType): Promise<AnalysisResult> => {
    if (provider === "openai-compatible") {
      return runOpenAIFn(inputText, {
        apiKey: getProviderApiKey("openai-compatible"),
        baseUrl: getProviderBaseUrl(),
        model: getActiveModelName("openai-compatible"),
        fetchFn: options?.fetchFn,
      });
    }
    return runGeminiFn(inputText, {
      apiKey: getProviderApiKey("gemini"),
      model: getActiveModelName("gemini"),
      disableModelFallback: hasBackupTier,
    });
  };

  try {
    if (
      !isProviderConfigured(primary) &&
      !options?.runGemini &&
      !options?.runOpenAICompatible
    ) {
      throw new GeminiAnalysisError(
        "MISSING_API_KEY",
        "Primary AI provider credentials are missing.",
        503
      );
    }
    return await runProvider(primary);
  } catch (primaryError) {
    const canFallbackFromMissingPrimary =
      primaryError instanceof GeminiAnalysisError &&
      primaryError.code === "MISSING_API_KEY" &&
      !isProviderConfigured(primary);

    if (
      (!isFallbackEligibleError(primaryError) &&
        !canFallbackFromMissingPrimary) ||
      !hasBackupTier
    ) {
      if (primaryError instanceof GeminiAnalysisError) {
        throw primaryError;
      }
      throw buildAllProvidersFailedError(primaryError);
    }

    let lastError: unknown = primaryError;

    if (backup) {
      try {
        const backupResult = await runProvider(backup);
        return {
          ...backupResult,
          meta: {
            ...backupResult.meta,
            notice:
              "Primary AI provider was temporarily unavailable; completed using the configured backup provider.",
          },
        };
      } catch (backupError) {
        lastError = backupError;
      }
    }

    if (finalFallback) {
      try {
        const finalResult = await runOpenAIFn(inputText, {
          apiKey: finalFallback.apiKey,
          baseUrl: finalFallback.baseUrl,
          model: finalFallback.model,
          fetchFn: options?.fetchFn,
        });
        return {
          ...finalResult,
          meta: {
            ...finalResult.meta,
            notice: backup
              ? "Primary and backup AI providers were unavailable; completed using the final fallback provider."
              : "Primary AI provider was temporarily unavailable; completed using the configured backup provider.",
          },
        };
      } catch (finalError) {
        lastError = finalError;
      }
    }

    throw buildAllProvidersFailedError(lastError);
  }
}
