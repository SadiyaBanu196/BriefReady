"use client";

import { Download } from "lucide-react";

interface DownloadMarkdownButtonProps {
  text: string;
  filename: string;
  label?: string;
  className?: string;
}

export function DownloadMarkdownButton({
  text,
  filename,
  label = "Download Markdown",
  className = "",
}: DownloadMarkdownButtonProps) {
  function handleDownload() {
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap ${className}`}
      aria-label={label}
    >
      <Download className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
