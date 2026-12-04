import { css } from "@ispn/ui/css";
import Link from "next/link";
import { recordsByInitial } from "@/lib/records";

const styles = {
  list: css({
    display: "flex",
    flexWrap: "wrap",
    gap: "1",
    margin: "0",
    padding: "0",
    listStyle: "none",
    "& a, & span": {
      display: "block",
      minWidth: "9",
      paddingBlock: "1.5",
      borderRadius: "control",
      textAlign: "center",
      fontWeight: "600",
    },
    "& a": { textDecoration: "none", _hover: { background: "surface.tint" } },
    "& a[aria-current]": { background: "brand", color: "onBrand" },
    // Letters with no names: muted, not linked, but still readable (text.muted is 6.6:1).
    "& span": { color: "text.muted", fontWeight: "400" },
  }),
};

/** A–Z links to the letter pages; letters with no names yet are shown but not linked. */
export async function LetterNav({ current }: { current?: string }) {
  return (
    <nav aria-label="Names by initial letter">
      <ul className={styles.list}>
        {(await recordsByInitial()).map(({ letter, records }) => (
          <li key={letter}>
            {records.length ? (
              <Link
                href={`/names/${letter}`}
                aria-current={letter === current ? "page" : undefined}
                title={`${records.length} ${records.length === 1 ? "name" : "names"}`}
              >
                {letter}
              </Link>
            ) : (
              <span>
                {letter}
                <span className={css({ srOnly: true })}>: no names</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
