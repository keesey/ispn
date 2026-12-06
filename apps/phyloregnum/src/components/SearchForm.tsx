import { css, cx } from "@ispn/ui/css";
import { button } from "@ispn/ui/recipes";
import { MIN_QUERY_LENGTH } from "@/lib/search";

const styles = {
  form: css({ display: "flex", gap: "2", maxWidth: "measure" }),
  input: css({
    flex: "1",
    minWidth: "0",
    paddingInline: "3",
    paddingBlock: "2",
    border: "1px solid {colors.border.control}",
    borderRadius: "control",
    background: "surface",
    color: "text",
    fontSize: "body",
    _focusVisible: { outline: "2px solid {colors.focus}", outlineOffset: "1px" },
  }),
};

/** A plain GET form to /search, so search works without JavaScript and results can be linked. */
export function SearchForm({ query, className }: { query?: string; className?: string }) {
  return (
    <form action="/search" method="get" role="search" className={cx(styles.form, className)}>
      <label htmlFor="search-q" className={css({ srOnly: true })}>
        Search RegNum
      </label>
      <input
        id="search-q"
        className={styles.input}
        type="search"
        name="q"
        defaultValue={query}
        minLength={MIN_QUERY_LENGTH}
        placeholder="Clade name, author, specifier, or registration number"
        autoComplete="off"
        spellCheck={false}
      />
      <button type="submit" className={button()}>
        Search
      </button>
    </form>
  );
}
