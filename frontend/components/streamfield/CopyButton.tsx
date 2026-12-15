"use client";

import { useState } from "react";
import { useText } from "@/components/TextContext";

/** The copy control of a code block: the only client JS a code block needs. */
export default function CopyButton({ code }: { code: string }) {
  const t = useText();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable — ignore */
    }
  }

  return (
    <button
      onClick={copy}
      aria-label={t.code_copy_aria}
      className="absolute right-2.5 top-2.5 z-10 rounded-md border border-border bg-bg/70 px-2 py-1 font-mono text-[11px] text-muted opacity-0 backdrop-blur transition hover:border-primary hover:text-ink focus:opacity-100 group-hover:opacity-100"
    >
      {copied ? `✓ ${t.code_copied}` : t.code_copy}
    </button>
  );
}
