"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, HelpCircle, Quote } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { formatRequirementsAsMarkdown } from "@/lib/markdown";
import type { Requirement, RequirementStatus } from "@/lib/schema";

interface RequirementsPanelProps {
  requirements: Requirement[];
  onStatusChange: (id: string, status: RequirementStatus) => void;
}

const STATUS_META: Record<
  RequirementStatus,
  {
    badge: string;
    icon: typeof CheckCircle2;
  }
> = {
  Confirmed: {
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800",
    icon: CheckCircle2,
  },
  Unclear: {
    badge: "bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800",
    icon: HelpCircle,
  },
  Missing: {
    badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800",
    icon: AlertCircle,
  },
};

export function RequirementsPanel({
  requirements,
  onStatusChange,
}: RequirementsPanelProps) {
  const [filter, setFilter] = useState<"All" | RequirementStatus>("All");

  const counts = {
    All: requirements.length,
    Confirmed: requirements.filter((r) => r.status === "Confirmed").length,
    Unclear: requirements.filter((r) => r.status === "Unclear").length,
    Missing: requirements.filter((r) => r.status === "Missing").length,
  };

  const visible =
    filter === "All"
      ? requirements
      : requirements.filter((r) => r.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter requirements by status">
          {(["All", "Confirmed", "Unclear", "Missing"] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white dark:bg-indigo-600"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {tab} <span className="ml-1 opacity-75">{counts[tab]}</span>
              </button>
            );
          })}
        </div>

        <CopyButton
          text={formatRequirementsAsMarkdown(requirements)}
          label="Copy Requirements"
        />
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No requirements in the <strong>{filter}</strong> category.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((req) => {
            const meta = STATUS_META[req.status];
            const Icon = meta.icon;
            return (
              <article
                key={req.id}
                className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-slate-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                      >
                        <Icon className="h-3 w-3" />
                        {req.status}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {req.category}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {req.title}
                    </h4>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {req.description}
                    </p>
                  </div>

                  <label className="shrink-0">
                    <span className="sr-only">Change status for {req.title}</span>
                    <select
                      value={req.status}
                      onChange={(e) =>
                        onStatusChange(
                          req.id,
                          e.target.value as RequirementStatus
                        )
                      }
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Unclear">Unclear</option>
                      <option value="Missing">Missing</option>
                    </select>
                  </label>
                </div>

                <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {req.sourcePhrase ? (
                    <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                      <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
                          “{req.sourcePhrase}”
                        </p>
                        <span
                          className={`mt-1 inline-block text-[10px] font-medium uppercase tracking-wider ${
                            req.sourceVerified
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-amber-700 dark:text-amber-400"
                          }`}
                        >
                          {req.sourceVerified
                            ? "Verified verbatim in client text"
                            : "Unverified quote — check original wording"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] italic text-rose-700/90 dark:text-rose-400">
                      No supporting phrase found — missing from client input.
                    </p>
                  )}

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-600 dark:text-slate-300">Note:</span>{" "}
                    {req.rationale}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
