import { cva, cx } from "@ispn/ui/css";
import type { ReactNode } from "react";

const badge = cva({
  base: {
    display: "inline-block",
    paddingInline: "2.5",
    paddingBlock: "0.5",
    borderRadius: "full",
    fontSize: "sm",
    fontWeight: "600",
  },
  variants: {
    tone: {
      warning: {
        background: "warning.surface",
        boxShadow: "inset 0 0 0 1px {colors.warning.border}",
        color: "warning",
      },
      success: {
        background: "success.surface",
        boxShadow: "inset 0 0 0 1px {colors.success.border}",
        color: "success",
      },
    },
  },
});

/** A status beside a name: "Not yet published", "Conserved", "Suppressed". */
export function Badge({
  tone,
  title,
  className,
  children,
}: {
  tone: "warning" | "success";
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cx(badge({ tone }), className)} title={title}>
      {children}
    </span>
  );
}
