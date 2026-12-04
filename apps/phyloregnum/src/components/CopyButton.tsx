"use client";

import { css } from "@ispn/ui/css";
import { useEffect, useRef, useState } from "react";

const srOnly = css({ srOnly: true });

/**
 * Copies text to the clipboard, and says so for a moment: on the button, and to screen readers
 * through a live region (a focused button's new label is not reliably announced). Says so, too,
 * if the browser refuses.
 */
export function CopyButton({ text, className }: { text: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = (next: "copied" | "failed") => {
    setState(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  };

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            show("copied");
          } catch {
            show("failed");
          }
        }}
      >
        {state === "copied" ? "Copied" : state === "failed" ? "Couldn’t copy" : "Copy"}
      </button>
      <span role="status" className={srOnly}>
        {state === "copied"
          ? "Copied to the clipboard."
          : state === "failed"
            ? "Couldn’t copy. Select the citation and copy it instead."
            : ""}
      </span>
    </>
  );
}
