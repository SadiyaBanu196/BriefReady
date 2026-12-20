import { NextResponse } from "next/server";
import {
  getActiveModelName,
  getConfiguredProvider,
  isAIConfigured,
} from "@/lib/ai-provider";

export const dynamic = "force-dynamic";

export async function GET() {
  const provider = getConfiguredProvider();
  return NextResponse.json({
    ok: true,
    geminiConfigured: isAIConfigured(),
    provider,
    model: getActiveModelName(provider),
  });
}
