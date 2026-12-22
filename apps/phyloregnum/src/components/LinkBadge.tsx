import { css, cx } from "@ispn/ui/css";
import type { ReactNode } from "react";

/**
 * A small pill that links somewhere: a taxonomic database's record ("GBIF"), a code of
 * nomenclature ("ICZN"). Without `href`, it is shown muted and unlinked. `title` is the tooltip;
 * `srText` is read after the label by screen readers in place of it.
 */

const styles = {
  badge: css({
    display: "inline-block",
    paddingInline: "2",
    borderRadius: "full",
    background: "surface.raised",
    boxShadow: "inset 0 0 0 1px {colors.border}",
    // Interface text, whatever it is set in: a serif name string, a specifier.
    fontFamily: "sans",
    fontStyle: "normal",
    fontSize: "xs",
    fontWeight: "600",
    lineHeight: "1.8",
    textDecoration: "none",
  }),
  unlinked: css({ color: "text.muted" }),
  link: css({
    color: "link",
    _hover: { color: "link.hover", boxShadow: "inset 0 0 0 1px {colors.link}" },
    _visited: { color: "link.visited" },
  }),
};

export function LinkBadge({
  href,
  external = true,
  title,
  srText,
  className,
  children,
}: {
  href?: string;
  external?: boolean;
  title?: string;
  srText?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const content = (
    <>
      {children}
      {srText && <span className={css({ srOnly: true })}>{srText}</span>}
    </>
  );
  return href ? (
    <a
      href={href}
      rel={external ? "external" : undefined}
      className={cx(styles.badge, styles.link, className)}
      title={title}
    >
      {content}
    </a>
  ) : (
    <span className={cx(styles.badge, styles.unlinked, className)} title={title}>
      {content}
    </span>
  );
}
