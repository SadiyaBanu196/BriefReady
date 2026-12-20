import { AnalysisResultSchema, type AnalysisResult } from "@/lib/schema";

const DRAFT_STORAGE_KEY = "briefready:draft:v1";

export interface SavedDraft {
  inputText: string;
  analysis: AnalysisResult | null;
}

export function loadDraft(): SavedDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      inputText?: unknown;
      analysis?: unknown;
    };

    const inputText =
      typeof parsed?.inputText === "string" ? parsed.inputText : "";
    let analysis: AnalysisResult | null = null;

    if (parsed?.analysis != null) {
      const validated = AnalysisResultSchema.safeParse(parsed.analysis);
      if (validated.success) {
        analysis = validated.data;
      }
    }

    return { inputText, analysis };
  } catch {
    return null;
  }
}

export function saveDraft(draft: SavedDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota or private browsing errors cleanly.
  }
}

export function clearDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly.
  }
}
