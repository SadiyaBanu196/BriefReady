"use client";

import { Plus, Trash2 } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { formatBriefAsMarkdown } from "@/lib/markdown";
import type { ProjectBrief } from "@/lib/schema";

interface BriefEditorProps {
  brief: ProjectBrief;
  onChange: (updated: ProjectBrief) => void;
}

type ListField = "goals" | "targetUsers" | "scopeIn" | "scopeOut" | "constraints";

const LIST_SECTIONS: Array<{
  key: ListField;
  label: string;
  placeholder: string;
  addLabel: string;
}> = [
  {
    key: "goals",
    label: "Goals",
    placeholder: "e.g., Launch MVP booking flow before fall semester",
    addLabel: "Add goal",
  },
  {
    key: "targetUsers",
    label: "Target Users",
    placeholder: "e.g., Independent music tutors",
    addLabel: "Add user group",
  },
  {
    key: "scopeIn",
    label: "In Scope (MVP)",
    placeholder: "e.g., Tutor profiles and time-slot booking",
    addLabel: "Add in-scope item",
  },
  {
    key: "scopeOut",
    label: "Out of Scope / Deferred",
    placeholder: "e.g., AI matching (Phase 2)",
    addLabel: "Add excluded item",
  },
  {
    key: "constraints",
    label: "Constraints & Assumptions",
    placeholder: "e.g., Mobile-responsive web first; exact budget TBD",
    addLabel: "Add constraint",
  },
];

export function BriefEditor({ brief, onChange }: BriefEditorProps) {
  function updateListItem(field: ListField, index: number, value: string) {
    const next = [...brief[field]];
    next[index] = value;
    onChange({ ...brief, [field]: next });
  }

  function addListItem(field: ListField) {
    onChange({ ...brief, [field]: [...brief[field], ""] });
  }

  function removeListItem(field: ListField, index: number) {
    onChange({
      ...brief,
      [field]: brief[field].filter((_, i) => i !== index),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Editable Project Brief
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Every field is live-editable and included when you copy Markdown.
          </p>
        </div>
        <CopyButton
          text={formatBriefAsMarkdown(brief)}
          label="Copy Brief"
        />
      </div>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="brief-title"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400"
          >
            Project Title
          </label>
          <input
            id="brief-title"
            type="text"
            value={brief.title}
            onChange={(e) => onChange({ ...brief, title: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 transition-colors focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label
            htmlFor="brief-summary"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400"
          >
            Executive Summary
          </label>
          <textarea
            id="brief-summary"
            rows={3}
            value={brief.summary}
            onChange={(e) => onChange({ ...brief, summary: e.target.value })}
            className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 transition-colors focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {LIST_SECTIONS.map((section) => (
            <div
              key={section.key}
              className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/50"
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  {section.label}
                </span>
                <button
                  type="button"
                  onClick={() => addListItem(section.key)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {section.addLabel}
                </button>
              </div>
              <div className="space-y-2">
                {brief[section.key].length === 0 && (
                  <p className="text-xs italic text-slate-400">
                    No items yet.
                  </p>
                )}
                {brief[section.key].map((item, idx) => (
                  <div key={`${section.key}-${idx}`} className="flex items-start gap-2">
                    <input
                      type="text"
                      value={item}
                      placeholder={section.placeholder}
                      onChange={(e) =>
                        updateListItem(section.key, idx, e.target.value)
                      }
                      className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => removeListItem(section.key, idx)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
                      aria-label={`Remove ${section.label} item`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div>
          <label
            htmlFor="brief-timeline"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400"
          >
            Timeline & Budget Notes
          </label>
          <textarea
            id="brief-timeline"
            rows={2}
            value={brief.timelineAndBudget}
            onChange={(e) =>
              onChange({ ...brief, timelineAndBudget: e.target.value })
            }
            className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 transition-colors focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />
        </div>
      </div>
    </div>
  );
}
