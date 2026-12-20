"use client";

import { AlertTriangle, MessageSquareWarning } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { formatAmbiguitiesAsMarkdown } from "@/lib/markdown";
import type { UnansweredDecision, VaguePhrase } from "@/lib/schema";

interface AmbiguitiesPanelProps {
  vaguePhrases: VaguePhrase[];
  unansweredDecisions: UnansweredDecision[];
}

const IMPACT_STYLES = {
  High: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  Medium: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  Low: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};

export function AmbiguitiesPanel({
  vaguePhrases,
  unansweredDecisions,
}: AmbiguitiesPanelProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Vague Wording & Unanswered Decisions
          </h3>
          <p className="text-xs text-slate-500">
            Spot scope traps and undefined trade-offs before quoting or building.
          </p>
        </div>
        <CopyButton
          text={formatAmbiguitiesAsMarkdown(vaguePhrases, unansweredDecisions)}
          label="Copy Flags"
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquareWarning className="h-4 w-4 text-amber-600" />
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Vague Wording ({vaguePhrases.length})
          </h4>
        </div>

        {vaguePhrases.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
            No vague wording flagged in this description.
          </p>
        ) : (
          <div className="space-y-3">
            {vaguePhrases.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-4"
              >
                <p className="inline-block rounded bg-amber-100/80 px-2 py-0.5 font-mono text-xs font-medium text-amber-950">
                  “{item.phrase}”
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  <span className="font-semibold text-slate-900">Risk:</span>{" "}
                  {item.issue}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                  <span className="font-semibold text-indigo-700">
                    Clarify as:
                  </span>{" "}
                  {item.suggestedClarification}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-600" />
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Unanswered Decisions ({unansweredDecisions.length})
          </h4>
        </div>

        {unansweredDecisions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
            No major unanswered decisions detected.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {unansweredDecisions.map((decision) => (
              <div
                key={decision.id}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${IMPACT_STYLES[decision.impact]}`}
                >
                  {decision.impact} Impact
                </span>
                <h5 className="mt-2 text-sm font-semibold text-slate-900">
                  {decision.topic}
                </h5>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {decision.whyItMatters}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
