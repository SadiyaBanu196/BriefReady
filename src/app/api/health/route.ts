import { NextResponse } from "next/server";
import { getConfiguredModel, isGeminiConfigured } from "@/lib/gemini";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    model: getConfiguredModel(),
  });
}
