import { css } from "@ispn/ui/css";
import type { Person } from "@/lib/governance";
import { Email } from "./Email";

const styles = {
  // A role or group in one column, the people in the other; stacked on small screens.
  list: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", md: "12rem 1fr" },
    columnGap: "8",
    margin: "0",
    "& > dt": {
      paddingTop: { base: "4", md: "3" },
      color: "text.muted",
      fontFamily: "sans",
      fontSize: "sm",
      fontWeight: "600",
      md: { gridColumn: "1" },
    },
    "& > dd": {
      margin: "0",
      paddingBlock: { base: "1", md: "3" },
      md: { gridColumn: "2" },
    },
    // A rule between roles, across both columns.
    "& > dt:not(:first-child)": { md: { borderTop: "1px solid {colors.border}" } },
    "& > dt:not(:first-child) + dd": { md: { borderTop: "1px solid {colors.border}" } },
    "& > dd + dd": { md: { paddingTop: "0" } },
  }),
  name: css({ fontWeight: "600" }),
  organization: css({ color: "text.muted" }),
  email: css({ display: "block", fontSize: "sm" }),
};

function PersonEntry({ person }: { person: Person }) {
  return (
    <dd>
      <span className={styles.name}>{person.name}</span>
      {person.organization && <span className={styles.organization}>, {person.organization}</span>}
      {person.email && (
        <Email
          className={styles.email}
          user={person.email.split("@")[0]!}
          domain={person.email.split("@")[1]!}
        />
      )}
    </dd>
  );
}

/** People under headings: officers by title, or committee members by group. */
export function PeopleList({ groups }: { groups: { label: string; people: Person[] }[] }) {
  return (
    <dl className={styles.list}>
      {groups.flatMap(({ label, people }) => [
        <dt key={`${label}:dt`}>{label}</dt>,
        ...people.map((person) => <PersonEntry key={`${label}:${person.name}`} person={person} />),
      ])}
    </dl>
  );
}
