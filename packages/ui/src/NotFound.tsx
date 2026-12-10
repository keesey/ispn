import { css, cx } from "../styled-system/css";
import { container } from "../styled-system/recipes";
import { SUPPORT_EMAIL } from "./sites";

const styles = {
  page: css({ paddingBlock: { base: "16", md: "24" } }),
  title: css({ textStyle: "title", color: "heading", fontStyle: "italic" }),
  message: css({ marginTop: "4", maxWidth: "measure", color: "text.muted", fontSize: "lg" }),
};

/**
 * The body of a site's Not Found page: "Incertae Sedis", a taxon of uncertain placement. Each
 * app's not-found.tsx gives it its title ("Incertae Sedis | RegNum").
 */
export function NotFound() {
  return (
    <div className={cx(container(), styles.page)}>
      <h1 className={styles.title}>Incertae Sedis</h1>
      <p className={styles.message}>
        The page you requested cannot be found. Please try the <a href="/">Home Page</a>.
      </p>
      <p className={styles.message}>
        If you believe you have reached this page in error, please contact{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </div>
  );
}
