"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { formatDeliverablesAsMarkdown } from "@/lib/markdown";
import type { DeliverableItem } from "@/lib/schema";

interface DeliverablesPanelProps {
  deliverables: DeliverableItem[];
  onChange: (updated: DeliverableItem[]) => void;
}

export function DeliverablesPanel({
  deliverables,
  onChange,
}: DeliverablesPanelProps) {
  const [newItem, setNewItem] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const completed = deliverables.filter((d) => d.done).length;

  function toggleItem(id: string) {
    onChange(
      deliverables.map((d) => (d.id === id ? { ...d, done: !d.done } : d))
    );
  }

  function updateItem(id: string, patch: Partial<DeliverableItem>) {
    onChange(deliverables.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  function removeItem(id: string) {
    onChange(deliverables.filter((d) => d.id !== id));
  }

  function addItem(e: React.FormEvent) {
    e.preventDefault();
    const title = newItem.trim();
    if (!title) return;
    onChange([
      ...deliverables,
      {
        id: `del-${Date.now()}`,
        item: title,
        description: newDesc.trim() || "Added during discovery review.",
        done: false,
        linkedRequirementIds: [],
      },
    ]);
    setNewItem("");
    setNewDesc("");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Deliverables Checklist
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {completed} of {deliverables.length} completed · Click any label to edit.
          </p>
        </div>
        <CopyButton
          text={formatDeliverablesAsMarkdown(deliverables)}
          label="Copy Checklist"
        />
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
          style={{
            width: `${
              deliverables.length === 0
                ? 0
                : Math.round((completed / deliverables.length) * 100)
            }%`,
          }}
        />
      </div>

      <div className="space-y-2.5">
        {deliverables.map((d) => (
          <div
            key={d.id}
            className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
              d.done
                ? "border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-800/70 dark:bg-emerald-950/30"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/80"
            }`}
          >
            <input
              type="checkbox"
              checked={d.done}
              onChange={() => toggleItem(d.id)}
              className="mt-1 h-4 w-4 rounded border-slate-300 accent-emerald-600 cursor-pointer"
              aria-label={`Mark ${d.item} as ${d.done ? "incomplete" : "complete"}`}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <input
                type="text"
                value={d.item}
                onChange={(e) => updateItem(d.id, { item: e.target.value })}
                className={`w-full bg-transparent text-sm font-medium focus:rounded focus:bg-white focus:px-1.5 focus:outline-none dark:focus:bg-slate-950 ${
                  d.done ? "text-slate-500 line-through dark:text-slate-400" : "text-slate-900 dark:text-white"
                }`}
              />
              <input
                type="text"
                value={d.description}
                onChange={(e) =>
                  updateItem(d.id, { description: e.target.value })
                }
                className="w-full bg-transparent text-xs text-slate-600 focus:rounded focus:bg-white focus:px-1.5 focus:outline-none dark:text-slate-300 dark:focus:bg-slate-950"
              />
              {d.linkedRequirementIds.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {d.linkedRequirementIds.map((reqId) => (
                    <span
                      key={reqId}
                      className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    >
                      {reqId}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeItem(d.id)}
              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
              aria-label={`Remove ${d.item}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <form
        onSubmit={addItem}
        className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40"
      >
        <p className="mb-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          Add Deliverable
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder="Deliverable title"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Short description (optional)"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />
        </div>
        <button
          type="submit"
          className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add to checklist
        </button>
      </form>
    </div>
  );
}
