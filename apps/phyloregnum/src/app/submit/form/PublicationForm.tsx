"use client";

import { missingFromPublication, type Publication } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { button, note } from "@ispn/ui/recipes";
import { useState, useTransition } from "react";
import { savePublicationAction, type PublicationResult } from "../actions";
import { emptyPublication, PublicationEditor } from "./editors";
import { Checkbox, fieldStyles, preventEnterSubmit } from "./fields";

const styles = {
  form: css({ marginTop: "8", maxWidth: "3xl" }),
  block: css({ gridColumn: { md: "span 6" } }),
  footer: css({ display: "grid", gap: "3", marginTop: "8", fontSize: "sm" }),
  muted: css({ color: "text.muted" }),
};

/** "a", "a and b", "a, b and c". */
function listOf(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/**
 * The publication of a registered name, the one thing its submitter may still change. Once it is
 * filled out, reviewers can confirm the publication (Art. 8.1).
 */
export function PublicationForm({ id, initial }: { id: string; initial?: Publication }) {
  const [publication, setPublication] = useState(initial);
  const [result, setResult] = useState<PublicationResult>();
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const missing = publication ? missingFromPublication(publication) : [];

  const change = (p: Publication | undefined) => {
    setPublication(p);
    setDirty(true);
  };

  return (
    <form
      className={styles.form}
      noValidate
      onKeyDown={preventEnterSubmit}
      onSubmit={(e) => {
        e.preventDefault();
        // aria-disabled rather than disabled, so the button keeps focus; it still does nothing.
        if (pending || !dirty) return;
        startTransition(async () => {
          const saved = await savePublicationAction(id, publication);
          setResult(saved);
          if (saved.ok) setDirty(false);
        });
      }}
    >
      <div className={fieldStyles.grid}>
        <Checkbox
          label="The work establishing this name is already published or in press"
          checked={!!publication}
          onChange={(published) => change(published ? emptyPublication() : undefined)}
        />
        {publication && (
          <div className={styles.block}>
            <PublicationEditor publication={publication} onChange={change} />
          </div>
        )}
      </div>
      <div className={styles.footer}>
        {result && !result.ok && (
          <p className={cx(note())} role="alert">
            {result.error}
          </p>
        )}
        {/* Always present, so screen readers announce the save. */}
        <p className={styles.muted} role="status">
          {result?.ok && !dirty && !pending ? "Saved." : ""}
        </p>
        <div>
          <button type="submit" className={button()} aria-disabled={pending || !dirty || undefined}>
            {pending ? "Saving…" : "Save publication"}
          </button>
        </div>
        {publication && (
          <p className={styles.muted}>
            {missing.length
              ? `Reviewers can confirm the publication once its ${listOf(missing)} ${missing.length === 1 ? "is" : "are"} filled out.`
              : "Once the work is published, reviewers will confirm that its definition matches the registered one, and the registration number becomes permanent."}
          </p>
        )}
      </div>
    </form>
  );
}
