import { NextResponse } from "next/server";
import { buildDemoAnalysis } from "@/lib/demo-analyzer";
import {
  GeminiAnalysisError,
  analyzeWithGemini,
  isGeminiConfigured,
} from "@/lib/gemini";
import { AnalyzeRequestSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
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

  if (!isGeminiConfigured()) {
    if (allowDemoFallback) {
      return NextResponse.json(
        buildDemoAnalysis(
          inputText,
          "Live Gemini AI is unavailable because GEMINI_API_KEY is not configured. Showing clearly labeled Demo Mode output."
        )
      );
    }

    return NextResponse.json(
      {
        code: "MISSING_API_KEY",
        message:
          "GEMINI_API_KEY is not configured on the server. Add a free Google AI Studio API key to enable live AI analysis.",
      },
      { status: 503 }
    );
  }

  try {
    const result = await analyzeWithGemini(inputText);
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
