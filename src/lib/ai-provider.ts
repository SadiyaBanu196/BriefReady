import {
  GeminiAnalysisError,
  SYSTEM_PROMPT,
  analyzeWithGemini,
  finalizeLiveAnalysis,
  getConfiguredModel,
  isQuotaError,
  isUnavailableError,
} from "@/lib/gemini";
import type { AnalysisResult } from "@/lib/schema";

export type AIProviderType = "gemini" | "openai-compatible";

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

/** Resolves the active AI provider from server-side environment variables. */
export function getConfiguredProvider(): AIProviderType {
  const raw = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (raw === "openai-compatible" || raw === "openai") {
    return "openai-compatible";
  }
  if (raw === "gemini") {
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

/** Returns true when the active primary provider has all required server-side config. */
export function isAIConfigured(): boolean {
  return isProviderConfigured(getConfiguredProvider());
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
  }
): Promise<AnalysisResult> {
  const apiKey = options?.apiKey ?? getProviderApiKey("openai-compatible");
  const baseUrl = (options?.baseUrl ?? getProviderBaseUrl()).replace(
    /\/+$/,
    ""
  );
  const model = options?.model ?? getActiveModelName("openai-compatible");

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
  let response: Response;

  try {
    response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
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
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new GeminiAnalysisError(
      "UPSTREAM_ERROR",
      "Could not reach the configured AI provider right now. Please try again in a moment, or preview using Demo Mode.",
      502
    );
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
      (response.status === 400 && /model|not found|unknown|invalid/i.test(detail))
    ) {
      throw new GeminiAnalysisError(
        "INVALID_MODEL",
        `The configured model "${model}" was rejected by the AI provider. Check AI_MODEL.`,
        400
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
  return (
    error instanceof GeminiAnalysisError &&
    (error.httpStatus === 429 || error.httpStatus === 503)
  );
}

/**
 * Routes analysis to the configured primary AI provider, and if it fails with
 * 429 or 503, tries a configured backup provider once before surfacing an error.
 */
export async function analyzeWithConfiguredProvider(
  inputText: string,
  options?: {
    runGemini?: typeof analyzeWithGemini;
    runOpenAICompatible?: typeof analyzeWithOpenAICompatible;
  }
): Promise<AnalysisResult> {
  const primary = getConfiguredProvider();
  const backup = getBackupProvider(primary);

  const runProvider = (provider: AIProviderType): Promise<AnalysisResult> => {
    if (provider === "openai-compatible") {
      return (options?.runOpenAICompatible ?? analyzeWithOpenAICompatible)(
        inputText
      );
    }
    return (options?.runGemini ?? analyzeWithGemini)(inputText, {
      apiKey: getProviderApiKey("gemini"),
      model: getActiveModelName("gemini"),
    });
  };

  try {
    return await runProvider(primary);
  } catch (primaryError) {
    if (!isFallbackEligibleError(primaryError) || !backup) {
      if (primaryError instanceof GeminiAnalysisError) {
        throw primaryError;
      }
      throw new GeminiAnalysisError(
        "UPSTREAM_ERROR",
        "Could not reach the configured AI provider right now. Please try again in a moment, or preview using Demo Mode.",
        502
      );
    }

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
      if (backupError instanceof GeminiAnalysisError) {
        throw backupError;
      }
      throw new GeminiAnalysisError(
        "UPSTREAM_ERROR",
        "Both primary and backup AI providers are currently unavailable. Please try again in a moment, or preview using Demo Mode.",
        502
      );
    }
  }
}
