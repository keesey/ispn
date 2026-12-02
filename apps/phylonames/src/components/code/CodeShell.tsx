import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { ReactNode } from "react";
import { CodeNav } from "./CodeNav";

const styles = {
  layout: css({
    display: "grid",
    gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "18rem minmax(0, 1fr)" },
    gap: { base: "6", lg: "12" },
    paddingBlock: { base: "6", lg: "10" },
  }),
  sidebar: css({
    fontSize: "sm",
    lineHeight: "1.4",
    lg: {
      position: "sticky",
      top: "4",
      alignSelf: "start",
      maxHeight: "calc(100vh - {spacing.8})",
      overflowY: "auto",
      paddingRight: "2",
    },
    "@media print": { display: "none" },
  }),
  // On small screens the contents fold away behind a toggle. On large screens they are always
  // shown and the toggle is hidden (where the browser supports styling the details content).
  toggle: css({
    border: "1px solid {colors.border}",
    borderRadius: "card",
    background: "surface.raised",
    "& > summary": {
      paddingInline: "4",
      paddingBlock: "3",
      color: "heading",
      fontWeight: "600",
      cursor: "pointer",
    },
    "& > summary + *": { paddingInline: "2", paddingBottom: "3" },
    lg: {
      "@supports selector(::details-content)": {
        border: "0",
        background: "transparent",
        "& > summary": { display: "none" },
        "&::details-content": { contentVisibility: "visible", height: "auto" },
        "& > summary + *": { padding: "0" },
      },
    },
  }),
};

/** Layout for every page of the Code: the table of contents beside the text. */
export function CodeShell({ current, children }: { current: string; children: ReactNode }) {
  return (
    <div className={cx(container(), styles.layout)}>
      <nav className={styles.sidebar} aria-label="PhyloCode contents">
        <details className={styles.toggle}>
          <summary>Contents</summary>
          <CodeNav current={current} />
        </details>
      </nav>
      <div>{children}</div>
    </div>
  );
}
