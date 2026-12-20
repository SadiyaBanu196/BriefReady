"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckSquare,
  ClipboardList,
  FileText,
  HelpCircle,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { AmbiguitiesPanel } from "@/components/AmbiguitiesPanel";
import { BriefEditor } from "@/components/BriefEditor";
import { CopyButton } from "@/components/CopyButton";
import { DeliverablesPanel } from "@/components/DeliverablesPanel";
import { DownloadMarkdownButton } from "@/components/DownloadMarkdownButton";
import { QuestionsPanel } from "@/components/QuestionsPanel";
import { RequirementsPanel } from "@/components/RequirementsPanel";
import { computeReadinessStats } from "@/lib/grounding";
import {
  buildMarkdownFilename,
  formatAnalysisAsMarkdown,
} from "@/lib/markdown";
import { SAMPLE_BRIEFS } from "@/lib/samples";
import {
  MAX_INPUT_CHARS,
  MIN_INPUT_CHARS,
  type AnalysisResult,
  type ClientQuestion,
  type DeliverableItem,
  type ProjectBrief,
  type RequirementStatus,
} from "@/lib/schema";
import { clearDraft, loadDraft, saveDraft } from "@/lib/storage";

type WorkspaceTab =
  | "brief"
  | "requirements"
  | "ambiguities"
  | "deliverables"
  | "questions";

interface HealthInfo {
  geminiConfigured: boolean;
  model: string;
}

interface ErrorState {
  code: string;
  message: string;
}

export function BriefReadyApp() {
  const [inputText, setInputText] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("requirements");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = loadDraft();
    if (saved) {
      setInputText(saved.inputText);
      setAnalysis(saved.analysis);
    }
    setHydrated(true);

    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.geminiConfigured === "boolean") {
          setHealth({
            geminiConfigured: data.geminiConfigured,
            model: typeof data.model === "string" ? data.model : "",
          });
        }
      })
      .catch(() => {
        // Health check is informational only.
      });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveDraft({ inputText, analysis });
  }, [hydrated, inputText, analysis]);

  const readiness = useMemo(
    () => computeReadinessStats(analysis?.requirements ?? []),
    [analysis]
  );

  const fullMarkdown = useMemo(
    () => (analysis ? formatAnalysisAsMarkdown(analysis) : ""),
    [analysis]
  );

  async function runAnalysis(options?: {
    overrideText?: string;
    demoOnly?: boolean;
  }) {
    const text = (options?.overrideText ?? inputText).trim();
    if (text.length < MIN_INPUT_CHARS) {
      setError({
        code: "VALIDATION_ERROR",
        message: `Please enter at least ${MIN_INPUT_CHARS} characters describing the project.`,
      });
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      if (options?.demoOnly) {
        const { buildDemoAnalysis } = await import("@/lib/demo-analyzer");
        const demoResult = buildDemoAnalysis(
          text,
          "Previewing clearly labeled Demo Mode output after live AI limit or error. This is not live Gemini AI analysis."
        );
        setAnalysis(demoResult);
        setActiveTab("requirements");
        return;
      }

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputText: text,
          allowDemoFallback: true,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError({
          code: typeof payload?.code === "string" ? payload.code : "ERROR",
          message:
            typeof payload?.message === "string"
              ? payload.message
              : "Could not analyze this brief. Please try again.",
        });
        return;
      }

      setAnalysis(payload as AnalysisResult);
      setActiveTab("requirements");
    } catch {
      setError({
        code: "NETWORK_ERROR",
        message:
          "Network error while reaching the analyzer endpoint. Check your connection and try again.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  function handleSelectSample(text: string) {
    setInputText(text);
    setError(null);
  }

  function handleReset() {
    setInputText("");
    setAnalysis(null);
    setError(null);
    clearDraft();
  }

  function updateBrief(brief: ProjectBrief) {
    setAnalysis((prev) => (prev ? { ...prev, projectBrief: brief } : prev));
  }

  function updateRequirementStatus(id: string, status: RequirementStatus) {
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            requirements: prev.requirements.map((req) =>
              req.id === id ? { ...req, status } : req
            ),
          }
        : prev
    );
  }

  function updateDeliverables(deliverables: DeliverableItem[]) {
    setAnalysis((prev) => (prev ? { ...prev, deliverables } : prev));
  }

  function updateQuestions(clientQuestions: ClientQuestion[]) {
    setAnalysis((prev) => (prev ? { ...prev, clientQuestions } : prev));
  }

  const tabs: Array<{
    id: WorkspaceTab;
    label: string;
    count?: number;
    icon: typeof FileText;
  }> = [
    {
      id: "requirements",
      label: "Requirements",
      count: analysis?.requirements.length,
      icon: ClipboardList,
    },
    {
      id: "ambiguities",
      label: "Ambiguities",
      count: analysis
        ? analysis.vaguePhrases.length + analysis.unansweredDecisions.length
        : undefined,
      icon: AlertTriangle,
    },
    {
      id: "brief",
      label: "Project Brief",
      icon: FileText,
    },
    {
      id: "deliverables",
      label: "Deliverables",
      count: analysis?.deliverables.length,
      icon: CheckSquare,
    },
    {
      id: "questions",
      label: "Client Questions",
      count: analysis?.clientQuestions.length,
      icon: HelpCircle,
    },
  ];

  const isLive = health?.geminiConfigured === true;

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt="BriefReady logo"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-lg object-contain"
              priority
            />
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  BriefReady
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Turn vague client notes into clear, grounded briefs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {health !== null && !isLive && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Demo Mode (No API Key)
              </span>
            )}

            {(inputText || analysis) && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}

            {analysis && (
              <>
                <DownloadMarkdownButton
                  text={fullMarkdown}
                  filename={buildMarkdownFilename(analysis.projectBrief.title)}
                />
                <CopyButton
                  text={fullMarkdown}
                  label="Copy Full Brief"
                  copiedLabel="Copied Markdown"
                  variant="primary"
                />
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
          {/* Left Column: Input + Readiness */}
          <div className="space-y-4 lg:sticky lg:top-20">
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h1 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
                  Client Project Input
                </h1>
                <span className="font-mono text-[11px] text-slate-400">
                  {inputText.length.toLocaleString()} /{" "}
                  {MAX_INPUT_CHARS.toLocaleString()}
                </span>
              </div>

              <p className="mb-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Paste an email, Slack message, or rough project note. No sign-in
                needed. Drafts stay saved in your browser.
              </p>

              <label htmlFor="client-brief-input" className="sr-only">
                Client project description
              </label>
              <textarea
                id="client-brief-input"
                rows={8}
                maxLength={MAX_INPUT_CHARS}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Paste a vague client description here — e.g. 'We want an app like Airbnb for local tutors, super fast, mobile-friendly, maybe AI later, launch ASAP on a lean budget…'"
                className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950"
              />

              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Try a sample brief
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_BRIEFS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleSelectSample(sample.text)}
                      title={sample.summary}
                      className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300 cursor-pointer"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/50 dark:text-rose-200"
                >
                  <p className="font-semibold">
                    {error.code === "QUOTA_EXHAUSTED"
                      ? "Free Gemini quota reached"
                      : error.code === "RATE_LIMITED"
                        ? "Too many requests"
                        : "Analysis could not complete"}
                  </p>
                  <p className="mt-1 leading-relaxed">{error.message}</p>
                  {(error.code === "QUOTA_EXHAUSTED" ||
                    error.code === "RATE_LIMITED" ||
                    error.code === "UPSTREAM_ERROR" ||
                    error.code === "MISSING_API_KEY") && (
                    <button
                      type="button"
                      onClick={() => runAnalysis({ demoOnly: true })}
                      className="mt-2 inline-flex items-center rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-800 ring-1 ring-rose-200 hover:bg-rose-100 dark:bg-slate-900 dark:text-rose-200 dark:ring-rose-800 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Preview in clearly labeled Demo Mode
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={isLoading}
                onClick={() => runAnalysis()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing requirements…
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    Analyze Brief
                  </>
                )}
              </button>

              <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                Privacy note: Avoid pasting passwords or confidential client
                secrets when using the free-tier Gemini API.
              </p>
            </section>

            {/* Readiness Snapshot */}
            {analysis && (
              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Brief Readiness
                  </h2>
                  <span className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                    {readiness.scorePercent}%
                  </span>
                </div>

                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      readiness.scorePercent >= 70
                        ? "bg-emerald-500"
                        : readiness.scorePercent >= 40
                          ? "bg-amber-500"
                          : "bg-rose-500"
                    }`}
                    style={{ width: `${readiness.scorePercent}%` }}
                  />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-emerald-50/80 px-2 py-2 dark:bg-emerald-950/50">
                    <p className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
                      {readiness.confirmed}
                    </p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-emerald-700/80 dark:text-emerald-300/80">
                      Confirmed
                    </p>
                  </div>
                  <div className="rounded-lg bg-amber-50/80 px-2 py-2 dark:bg-amber-950/50">
                    <p className="font-mono text-base font-bold text-amber-700 dark:text-amber-400">
                      {readiness.unclear}
                    </p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-amber-800/80 dark:text-amber-300/80">
                      Unclear
                    </p>
                  </div>
                  <div className="rounded-lg bg-rose-50/80 px-2 py-2 dark:bg-rose-950/50">
                    <p className="font-mono text-base font-bold text-rose-700 dark:text-rose-400">
                      {readiness.missing}
                    </p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-rose-700/80 dark:text-rose-300/80">
                      Missing
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    Source grounding:{" "}
                    <strong className="text-slate-700 dark:text-slate-200">
                      {analysis.meta.groundingStats.verified}/
                      {analysis.meta.groundingStats.totalWithSource}
                    </strong>{" "}
                    quotes verified verbatim
                  </span>
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Workspace */}
          <div className="min-w-0 space-y-4">
            {analysis?.meta.mode === "demo" && (
              <div
                role="status"
                className="flex flex-wrap items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="min-w-0 flex-1 leading-relaxed">
                  <span className="font-semibold uppercase tracking-wide">
                    Demo Mode — Not Live AI:{" "}
                  </span>
                  {analysis.meta.notice ??
                    "Showing deterministic demo analysis. Configure GEMINI_API_KEY for live Gemini AI."}
                </div>
              </div>
            )}

            {!analysis ? (
              <section className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 sm:p-12 dark:border-slate-700 dark:bg-slate-900/70">
                <div className="mx-auto max-w-lg text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <ClipboardList className="h-6 w-6" />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                    Ready to structure a messy brief
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                    Paste a client project description on the left (or pick one
                    of the sample briefs) and click{" "}
                    <strong className="text-slate-800 dark:text-slate-200">Analyze Brief</strong>.
                  </p>
                  <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
                    {[
                      {
                        title: "Grounded requirements",
                        desc: "Confirmed, Unclear, and Missing tags with verified source quotes.",
                      },
                      {
                        title: "Vague wording detector",
                        desc: "Flags fuzzy phrases and unanswered decisions before quoting.",
                      },
                      {
                        title: "Editable project brief",
                        desc: "Refine goals, scope boundaries, constraints, and timeline inline.",
                      },
                      {
                        title: "Checklist & questions",
                        desc: "Actionable deliverables and P0–P2 client questions ready to copy.",
                      },
                    ].map((card) => (
                      <div
                        key={card.title}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/60"
                      >
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {card.title}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {card.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            ) : (
              <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                {/* Tabs */}
                <div className="border-b border-slate-200 bg-slate-50/60 px-3 pt-2 sm:px-4 dark:border-slate-800 dark:bg-slate-900/60">
                  <div
                    className="flex gap-1 overflow-x-auto pb-2"
                    role="tablist"
                    aria-label="Brief workspace sections"
                  >
                    {tabs.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setActiveTab(tab.id)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                            isActive
                              ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
                              : "text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{tab.label}</span>
                          {typeof tab.count === "number" && (
                            <span
                              className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                isActive
                                  ? "bg-slate-900 text-white dark:bg-indigo-600"
                                  : "bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              {tab.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Panel */}
                <div className="p-4 sm:p-6">
                  {activeTab === "requirements" && (
                    <RequirementsPanel
                      requirements={analysis.requirements}
                      onStatusChange={updateRequirementStatus}
                    />
                  )}
                  {activeTab === "ambiguities" && (
                    <AmbiguitiesPanel
                      vaguePhrases={analysis.vaguePhrases}
                      unansweredDecisions={analysis.unansweredDecisions}
                    />
                  )}
                  {activeTab === "brief" && (
                    <BriefEditor
                      brief={analysis.projectBrief}
                      onChange={updateBrief}
                    />
                  )}
                  {activeTab === "deliverables" && (
                    <DeliverablesPanel
                      deliverables={analysis.deliverables}
                      onChange={updateDeliverables}
                    />
                  )}
                  {activeTab === "questions" && (
                    <QuestionsPanel
                      questions={analysis.clientQuestions}
                      onChange={updateQuestions}
                    />
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
