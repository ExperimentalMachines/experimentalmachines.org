"use client";

import { useState } from "react";

/** A command in a code block with a copy button, for visitors following the steps. */
export default function CopyBlock({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="mt-3 flex items-start gap-2 rounded border border-rule bg-plate">
      <pre className="min-w-0 flex-1 overflow-x-auto px-4 py-3 text-sm leading-6">
        <code>{text}</code>
      </pre>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label}`}
        className="m-2 shrink-0 rounded border border-rule px-2.5 py-1 text-xs text-ink-soft hover:border-blue hover:text-blue"
      >
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}
