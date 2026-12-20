import { afterEach, describe, expect, it, vi } from "vitest";
import { clearDraft, loadDraft, saveDraft } from "@/lib/storage";
import { buildDemoAnalysis } from "@/lib/demo-analyzer";
import { SAMPLE_BRIEFS } from "@/lib/samples";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("draft storage", () => {
  it("saves, loads, and clears valid drafts", () => {
    const memory = createMemoryStorage();
    vi.stubGlobal("window", { localStorage: memory });

    const sample = SAMPLE_BRIEFS[0];
    const analysis = buildDemoAnalysis(sample.text, "Demo notice");
    saveDraft({ inputText: sample.text, analysis });

    const loaded = loadDraft();
    expect(loaded?.inputText).toBe(sample.text);
    expect(loaded?.analysis?.projectBrief.title).toBe(
      analysis.projectBrief.title
    );

    clearDraft();
    expect(loadDraft()).toBeNull();
  });

  it("handles corrupted JSON cleanly without throwing", () => {
    const memory = createMemoryStorage();
    memory.setItem("briefready:draft:v1", "{broken json");
    vi.stubGlobal("window", { localStorage: memory });

    expect(loadDraft()).toBeNull();
  });

  it("keeps valid inputText while dropping schema-invalid analysis", () => {
    const memory = createMemoryStorage();
    memory.setItem(
      "briefready:draft:v1",
      JSON.stringify({ inputText: "Keep this input", analysis: { bad: true } })
    );
    vi.stubGlobal("window", { localStorage: memory });

    const loaded = loadDraft();
    expect(loaded).toEqual({ inputText: "Keep this input", analysis: null });
  });
});
