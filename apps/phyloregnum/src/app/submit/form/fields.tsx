"use client";

import { css, cx } from "@ispn/ui/css";
import { useId, type ReactNode } from "react";
import { withProvisions } from "@/components/Provisions";

/**
 * The submission form's controls. Each is controlled: it shows `value` and reports changes. An
 * optional text field reports an empty value as undefined, so absent fields stay absent in the
 * registration (and dates and disambiguating letters, which have a format, aren't checked when empty).
 */

export const fieldStyles = {
  grid: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", md: "repeat(6, minmax(0, 1fr))" },
    gap: "4",
  }),
  field: css({
    display: "grid",
    gap: "1",
    alignContent: "start",
    fontSize: "sm",
    "& > label, & > span:first-child": { fontWeight: "600", color: "heading" },
  }),
  control: css({
    width: "100%",
    paddingInline: "2.5",
    paddingBlock: "1.5",
    border: "1px solid {colors.border}",
    borderRadius: "control",
    backgroundColor: "surface",
    color: "text",
    font: "inherit",
    fontSize: "ui",
    _focusVisible: { outline: "2px solid {colors.brand}", outlineOffset: "1px" },
    "&[aria-invalid=true]": { borderColor: "warning" },
  }),
  // The browser's own arrow sits against the right edge; this chevron, drawn in the text's
  // colour, sits further in.
  select: css({
    appearance: "none",
    paddingRight: "9",
    backgroundImage:
      "linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%)",
    backgroundPosition: "calc(100% - 1.25rem) 50%, calc(100% - 0.9rem) 50%",
    backgroundSize: "0.35rem 0.35rem",
    backgroundRepeat: "no-repeat",
  }),
  italic: css({ fontStyle: "italic" }),
  hint: css({ color: "text.muted", fontSize: "sm" }),
  check: css({
    display: "flex",
    gap: "2",
    alignItems: "baseline",
    fontSize: "sm",
    "& input": { accentColor: "{colors.brand}" },
  }),
  small: css({
    paddingInline: "2",
    paddingBlock: "0.5",
    border: "1px solid {colors.border}",
    borderRadius: "control",
    background: "transparent",
    color: "text.muted",
    fontSize: "sm",
    cursor: "pointer",
    _hover: { color: "brand", borderColor: "brand" },
    _disabled: { opacity: 0.4, cursor: "default" },
  }),
};

/** How many of the six grid columns a field spans on wider screens. */
const SPANS = {
  1: css({ gridColumn: { md: "span 1" } }),
  2: css({ gridColumn: { md: "span 2" } }),
  3: css({ gridColumn: { md: "span 3" } }),
  4: css({ gridColumn: { md: "span 4" } }),
  6: css({ gridColumn: { md: "span 6" } }),
} as const;
export type Span = keyof typeof SPANS;

interface FieldProps {
  label: string;
  hint?: ReactNode;
  span?: Span;
  required?: boolean;
}

function Field({
  label,
  hint,
  span = 6,
  required,
  id,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={cx(fieldStyles.field, SPANS[span])}>
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      {children}
      {hint && (
        <span id={`${id}-hint`} className={fieldStyles.hint}>
          {withProvisions(hint)}
        </span>
      )}
    </div>
  );
}

type TextProps = FieldProps & {
  placeholder?: string;
  multiline?: boolean;
  type?: "text" | "email" | "url";
  /** The browser's autofill hint, e.g. "off" for a field it would mistake for a person's. */
  autoComplete?: string;
  /** Whether the text is a taxon name, set in italics. */
  italic?: boolean;
} & (
    | { optional?: false; value: string; onChange: (value: string) => void }
    | { optional: true; value: string | undefined; onChange: (value: string | undefined) => void }
  );

export function TextField(props: TextProps) {
  const id = useId();
  const {
    label,
    hint,
    span,
    required,
    placeholder,
    multiline,
    type = "text",
    autoComplete,
    italic,
  } = props;
  const change = (value: string) =>
    props.optional ? props.onChange(value === "" ? undefined : value) : props.onChange(value);
  const common = {
    id,
    className: cx(fieldStyles.control, italic && fieldStyles.italic),
    value: props.value ?? "",
    placeholder,
    autoComplete,
    required,
    "aria-describedby": hint ? `${id}-hint` : undefined,
  };
  return (
    <Field label={label} hint={hint} span={span} required={required} id={id}>
      {multiline ? (
        <textarea {...common} rows={3} onChange={(e) => change(e.target.value)} />
      ) : (
        <input {...common} type={type} onChange={(e) => change(e.target.value)} />
      )}
    </Field>
  );
}

export function SelectField<T extends string>(
  props: FieldProps & {
    options: readonly (readonly [T, string])[];
  } & (
      | { optional?: false; value: T; onChange: (value: T) => void }
      | { optional: true; value: T | undefined; onChange: (value: T | undefined) => void }
    ),
) {
  const id = useId();
  const { label, hint, span, required, options } = props;
  return (
    <Field label={label} hint={hint} span={span} required={required} id={id}>
      <select
        id={id}
        className={cx(fieldStyles.control, fieldStyles.select)}
        value={props.value ?? ""}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => {
          const value = e.target.value as T;
          if (props.optional) props.onChange(e.target.value === "" ? undefined : value);
          else props.onChange(value);
        }}
      >
        {props.optional && <option value="">—</option>}
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </Field>
  );
}

const radioStyles = {
  group: css({
    display: "grid",
    gap: "2",
    fontSize: "sm",
    "& legend": { marginBottom: "1", fontWeight: "600", color: "heading" },
  }),
  option: css({
    display: "flex",
    gap: "2",
    alignItems: "baseline",
    cursor: "pointer",
    "& input": { accentColor: "{colors.brand}" },
    "& strong": { fontWeight: "600" },
  }),
};

/** A choice among a few options, each shown with an optional explanation. */
export function RadioField<T extends string>({
  label,
  options,
  value,
  onChange,
  span = 6,
}: {
  label: string;
  options: readonly (readonly [T, string, ReactNode?])[];
  value: T;
  onChange: (value: T) => void;
  span?: Span;
}) {
  const name = useId();
  return (
    <fieldset className={cx(radioStyles.group, SPANS[span])}>
      <legend>{label}</legend>
      {options.map(([option, text, explanation]) => (
        <label key={option} className={radioStyles.option}>
          <input
            type="radio"
            name={name}
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
          />
          <span>
            <strong>{text}</strong>
            {explanation && (
              <span className={fieldStyles.hint}>: {withProvisions(explanation)}</span>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  span = 6,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  span?: Span;
}) {
  return (
    <label className={cx(fieldStyles.check, SPANS[span])}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

// ── Lists ──────────────────────────────────────────────────────────────────────────────────

const listStyles = {
  item: css({
    position: "relative",
    padding: "4",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    "& + &": { marginTop: "3" },
  }),
  head: css({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "2",
    marginBottom: "3",
    "& h4": { fontWeight: "600", color: "heading", fontSize: "sm" },
  }),
  controls: css({ display: "flex", gap: "1", marginLeft: "auto" }),
  add: css({ marginTop: "3" }),
};

/** Copies a list with one item replaced, removed, or moved by `by` places. */
export const lists = {
  replace: <T,>(list: T[], i: number, item: T) => list.map((x, j) => (j === i ? item : x)),
  remove: <T,>(list: T[], i: number) => list.filter((_, j) => j !== i),
  move: <T,>(list: T[], i: number, by: number) => {
    const copy = [...list];
    const [item] = copy.splice(i, 1);
    copy.splice(i + by, 0, item!);
    return copy;
  },
};

/**
 * A list of items edited in place, each in a box with its title (if any) and buttons to move it
 * up or down and remove it, and a button to add another.
 */
export function ListEditor<T>({
  items,
  onChange,
  title,
  addLabel,
  create,
  render,
  ordered = true,
  minimum = 0,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  title?: (item: T, i: number) => ReactNode;
  addLabel: string;
  create: () => T;
  render: (item: T, change: (item: T) => void, i: number) => ReactNode;
  ordered?: boolean;
  minimum?: number;
}) {
  return (
    <div>
      {items.map((item, i) => (
        <div key={i} className={listStyles.item}>
          <div className={listStyles.head}>
            {title && <h4>{title(item, i)}</h4>}
            <div className={listStyles.controls}>
              {ordered && (
                <>
                  <button
                    type="button"
                    className={fieldStyles.small}
                    disabled={i === 0}
                    onClick={() => onChange(lists.move(items, i, -1))}
                    aria-label="Move up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className={fieldStyles.small}
                    disabled={i === items.length - 1}
                    onClick={() => onChange(lists.move(items, i, 1))}
                    aria-label="Move down"
                  >
                    ↓
                  </button>
                </>
              )}
              <button
                type="button"
                className={fieldStyles.small}
                disabled={items.length <= minimum}
                onClick={() => onChange(lists.remove(items, i))}
              >
                Remove
              </button>
            </div>
          </div>
          {render(item, (next) => onChange(lists.replace(items, i, next)), i)}
        </div>
      ))}
      <button
        type="button"
        className={cx(fieldStyles.small, listStyles.add)}
        onClick={() => onChange([...items, create()])}
      >
        + {addLabel}
      </button>
    </div>
  );
}
