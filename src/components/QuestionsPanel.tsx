"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { formatQuestionsAsMarkdown } from "@/lib/markdown";
import type { ClientQuestion, QuestionPriority } from "@/lib/schema";

interface QuestionsPanelProps {
  questions: ClientQuestion[];
  onChange: (updated: ClientQuestion[]) => void;
}

const PRIORITY_BADGE: Record<QuestionPriority, string> = {
  P0: "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800",
  P1: "bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800",
  P2: "bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
};

const PRIORITY_ORDER: Record<QuestionPriority, number> = {
  P0: 0,
  P1: 1,
  P2: 2,
};

export function QuestionsPanel({ questions, onChange }: QuestionsPanelProps) {
  const [filter, setFilter] = useState<"All" | QuestionPriority>("All");
  const [newQuestion, setNewQuestion] = useState("");
  const [newPriority, setNewPriority] = useState<QuestionPriority>("P0");
  const [newReason, setNewReason] = useState("");

  const sorted = [...questions].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  );

  const visible =
    filter === "All" ? sorted : sorted.filter((q) => q.priority === filter);

  function updateQuestion(id: string, patch: Partial<ClientQuestion>) {
    onChange(questions.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }

  function removeQuestion(id: string) {
    onChange(questions.filter((q) => q.id !== id));
  }

  function addQuestion(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newQuestion.trim();
    if (!trimmed) return;
    onChange([
      ...questions,
      {
        id: `q-${Date.now()}`,
        question: trimmed,
        priority: newPriority,
        reason: newReason.trim() || "Added during review.",
        linkedItem: "Scope",
      },
    ]);
    setNewQuestion("");
    setNewReason("");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter questions by priority">
          {(["All", "P0", "P1", "P2"] as const).map((tier) => {
            const count =
              tier === "All"
                ? questions.length
                : questions.filter((q) => q.priority === tier).length;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => setFilter(tier)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  filter === tier
                    ? "bg-slate-900 text-white dark:bg-indigo-600"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {tier} <span className="ml-1 opacity-75">{count}</span>
              </button>
            );
          })}
        </div>

        <CopyButton
          text={formatQuestionsAsMarkdown(questions)}
          label="Copy Questions"
        />
      </div>

      <div className="space-y-3">
        {visible.map((q) => (
          <div
            key={q.id}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  value={q.priority}
                  onChange={(e) =>
                    updateQuestion(q.id, {
                      priority: e.target.value as QuestionPriority,
                    })
                  }
                  aria-label="Question priority"
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${PRIORITY_BADGE[q.priority]}`}
                >
                  <option value="P0">P0 · Blocker</option>
                  <option value="P1">P1 · Important</option>
                  <option value="P2">P2 · Phase 2</option>
                </select>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {q.linkedItem}
                </span>
              </div>
              <button
                type="button"
                onClick={() => removeQuestion(q.id)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
                aria-label="Remove question"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <textarea
              rows={2}
              value={q.question}
              onChange={(e) =>
                updateQuestion(q.id, { question: e.target.value })
              }
              className="mt-2.5 w-full resize-y rounded-lg border border-transparent bg-slate-50/70 px-2.5 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-950"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-600 dark:text-slate-300">Why ask:</span>{" "}
              {q.reason}
            </p>
          </div>
        ))}
      </div>

      <form
        onSubmit={addQuestion}
        className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40"
      >
        <p className="mb-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          Add Client Question
        </p>
        <div className="space-y-2">
          <textarea
            rows={2}
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="Write a clear, specific question for the client…"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />
          <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
            <select
              value={newPriority}
              onChange={(e) =>
                setNewPriority(e.target.value as QuestionPriority)
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="P0">P0 · Blocker</option>
              <option value="P1">P1 · Important</option>
              <option value="P2">P2 · Phase 2</option>
            </select>
            <input
              type="text"
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              placeholder="Why this matters (optional)"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
          </div>
        </div>
        <button
          type="submit"
          className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add question
        </button>
      </form>
    </div>
  );
}
