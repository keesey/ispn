import { css, cx } from "@ispn/ui/css";

const badge = css({
  display: "inline-block",
  paddingInline: "2.5",
  paddingBlock: "0.5",
  borderRadius: "full",
  background: "warning.surface",
  boxShadow: "inset 0 0 0 1px {colors.warning.border}",
  color: "warning",
  fontSize: "sm",
  fontWeight: "600",
});

/**
 * Marks a name that is registered but not yet published: its registration number is temporary
 * and it is not established (Arts. 7.2, 8.1).
 */
export function UnpublishedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cx(badge, className)}
      title="Registered with a temporary number; publication not yet confirmed"
    >
      Not yet published
    </span>
  );
}
