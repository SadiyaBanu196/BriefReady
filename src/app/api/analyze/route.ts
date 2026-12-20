import { NextResponse } from "next/server";
import {
  analyzeWithConfiguredProvider,
  isAIConfigured,
} from "@/lib/ai-provider";
import { buildDemoAnalysis } from "@/lib/demo-analyzer";
import { GeminiAnalysisError } from "@/lib/gemini";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { AnalyzeRequestSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rateLimit = checkRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        message: `Too many analysis requests. Please wait ${rateLimit.retryAfterSeconds}s and try again.`,
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
          "X-RateLimit-Limit": String(rateLimit.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil(rateLimit.resetAt / 1000)),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        code: "INVALID_JSON",
        message: "Request body must be valid JSON.",
      },
      { status: 400 }
    );
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        message:
          parsed.error.issues[0]?.message ??
          "Please provide a valid project description.",
      },
      { status: 400 }
    );
  }

  const { inputText, allowDemoFallback } = parsed.data;

  if (!isAIConfigured()) {
    if (allowDemoFallback) {
      return NextResponse.json(
        buildDemoAnalysis(
          inputText,
          "Live AI is unavailable because GEMINI_API_KEY (or AI_API_KEY) is not configured. Showing clearly labeled Demo Mode output."
        )
      );
    }

    return NextResponse.json(
      {
        code: "MISSING_API_KEY",
        message:
          "Server AI credentials are not configured (set GEMINI_API_KEY, or AI_PROVIDER / AI_BASE_URL / AI_API_KEY / AI_MODEL) to enable live AI analysis.",
      },
      { status: 503 }
    );
  }

  try {
    const result = await analyzeWithConfiguredProvider(inputText);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof GeminiAnalysisError) {
      return NextResponse.json(
        {
          code: error.code,
          message: error.message,
        },
        { status: error.httpStatus }
      );
    }

    return NextResponse.json(
      {
        code: "UPSTREAM_ERROR",
        message: "Unexpected error while analyzing the brief. Please try again.",
      },
      { status: 500 }
    );
  }
}
