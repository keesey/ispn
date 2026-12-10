"use client";

import { css, cx } from "@ispn/ui/css";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { withProvisions } from "@/components/Provisions";
import { IssueScope, useIssueProps } from "./issues";

/**
 * The submission form's controls. Each is controlled: it shows `value` and reports changes. An
 * optional text field reports an empty value as undefined, so absent fields stay absent in the
 * registration (and dates and disambiguating letters, which have a format, aren't checked when empty).
 */

/**
 * For a form's onKeyDown. Enter in a text field would otherwise submit the whole form, which on a
 * long form is more likely a slip than a request to save. Textareas, buttons and links keep it.
 */
export function preventEnterSubmit(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key === "Enter" && !e.nativeEvent.isComposing && e.target instanceof HTMLInputElement) {
    e.preventDefault();
  }
}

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
    border: "1px solid {colors.border.control}",
    borderRadius: "control",
    backgroundColor: "surface",
    color: "text",
    font: "inherit",
    fontSize: "ui",
    _focusVisible: { outline: "2px solid {colors.brand}", outlineOffset: "1px" },
    "&[aria-invalid=true]": { borderColor: "danger" },
  }),
  // The browser's own arrow sits against the right edge; this chevron, drawn in the text's
  // color, sits further in.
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
  /** Where the validator reports problems with this field, within the IssueScope: "email". */
  path?: string;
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
  onBlur?: () => void;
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
    path,
    onBlur,
  } = props;
  const issueProps = useIssueProps(path, hint ? `${id}-hint` : undefined);
  const change = (value: string) =>
    props.optional ? props.onChange(value === "" ? undefined : value) : props.onChange(value);
  const common = {
    id,
    className: cx(fieldStyles.control, italic && fieldStyles.italic),
    value: props.value ?? "",
    placeholder,
    autoComplete,
    required,
    onBlur,
    ...issueProps,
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
    /** Options shown but not selectable. */
    disabled?: (value: T) => boolean;
  } & (
      | { optional?: false; value: T; onChange: (value: T) => void }
      | { optional: true; value: T | undefined; onChange: (value: T | undefined) => void }
    ),
) {
  const id = useId();
  const { label, hint, span, required, options, disabled, path } = props;
  const issueProps = useIssueProps(path, hint ? `${id}-hint` : undefined);
  return (
    <Field label={label} hint={hint} span={span} required={required} id={id}>
      <select
        id={id}
        className={cx(fieldStyles.control, fieldStyles.select)}
        value={props.value ?? ""}
        required={required}
        {...issueProps}
        onChange={(e) => {
          const value = e.target.value as T;
          if (props.optional) props.onChange(e.target.value === "" ? undefined : value);
          else props.onChange(value);
        }}
      >
        {props.optional && <option value="">—</option>}
        {options.map(([value, text]) => (
          <option key={value} value={value} disabled={disabled?.(value)}>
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
    "& h3": { fontWeight: "600", color: "heading", fontSize: "sm" },
  }),
  controls: css({ display: "flex", gap: "1", marginLeft: "auto" }),
  // The fields on the left, the buttons beside them at the top right.
  beside: css({
    display: "flex",
    alignItems: "start",
    gap: "4",
    "& > :first-child": { flex: "1" },
  }),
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

/** What a list editor last did, for the announcement and to put focus back where it belongs. */
type ListAction =
  | { kind: "move"; to: number; by: -1 | 1 }
  | { kind: "remove"; at: number }
  | { kind: "add"; at: number };

/**
 * A list of items edited in place, each in a box with its title (if any) and buttons to move it
 * up or down and remove it, and a button to add another. With `beside`, an item has no title and
 * its buttons sit beside its fields instead of above them.
 *
 * Each item is a group named by `noun` and its position ("Author 2"), and its buttons name it
 * ("Remove author 2"). A change is announced, and focus follows the item: to its button in its
 * new place after a move (or the other one, if that end of the list disables it), to the item
 * after a removed one (or the add button), to a new item.
 */
export function ListEditor<T>({
  items,
  onChange,
  title,
  noun,
  addLabel,
  create,
  render,
  ordered = true,
  minimum = 0,
  beside = false,
  path,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  title?: (item: T, i: number) => ReactNode;
  /** What each item is, in lowercase: "author", "specifier". */
  noun: string;
  addLabel: string;
  create: () => T;
  render: (item: T, change: (item: T) => void, i: number) => ReactNode;
  ordered?: boolean;
  minimum?: number;
  /** Whether the buttons sit beside the item's fields, rather than above them with its title. */
  beside?: boolean;
  /** Where the validator reports problems with the items: "definition.specifiers". */
  path?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [action, setAction] = useState<ListAction>();
  const [message, setMessage] = useState("");
  const name = (i: number) => `${noun} ${i + 1}`;
  const Name = (i: number) => `${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${i + 1}`;

  const act = (next: T[], done: ListAction, said: string) => {
    onChange(next);
    setAction(done);
    setMessage(said);
  };

  // Once the list has changed, put focus where the action leaves the reader.
  useEffect(() => {
    if (!action || !root.current) return;
    const find = (selector: string) =>
      root.current!.querySelector<HTMLElement>(selector) ?? undefined;
    const enabled = (el: HTMLElement | undefined) =>
      el && !(el as HTMLButtonElement).disabled ? el : undefined;
    let target: HTMLElement | undefined;
    if (action.kind === "move") {
      const at = `[data-list-item="${action.to}"]`;
      const same = action.by < 0 ? "up" : "down";
      const other = action.by < 0 ? "down" : "up";
      target =
        enabled(find(`${at} [data-list-action="${same}"]`)) ??
        enabled(find(`${at} [data-list-action="${other}"]`)) ??
        find(at);
    } else if (action.kind === "remove") {
      target = find(`[data-list-item="${Math.min(action.at, items.length - 1)}"]`);
      if (!target) target = find(`[data-list-action="add"]`);
    } else {
      target = find(`[data-list-item="${action.at}"]`);
    }
    target?.focus();
    setAction(undefined);
  }, [action, items.length]);

  // An item's fields, and its buttons.
  const fields = (item: T, i: number) => {
    const rendered = render(item, (next) => onChange(lists.replace(items, i, next)), i);
    return path === undefined ? (
      rendered
    ) : (
      <IssueScope path={`${path}[${i}]`}>{rendered}</IssueScope>
    );
  };
  const controls = (i: number) => (
    <div className={listStyles.controls}>
      {ordered && (
        <>
          <button
            type="button"
            className={fieldStyles.small}
            disabled={i === 0}
            data-list-action="up"
            onClick={() =>
              act(
                lists.move(items, i, -1),
                { kind: "move", to: i - 1, by: -1 },
                `Moved ${name(i)} up. It is now ${name(i - 1)} of ${items.length}.`,
              )
            }
            aria-label={`Move ${name(i)} up`}
          >
            ↑
          </button>
          <button
            type="button"
            className={fieldStyles.small}
            disabled={i === items.length - 1}
            data-list-action="down"
            onClick={() =>
              act(
                lists.move(items, i, 1),
                { kind: "move", to: i + 1, by: 1 },
                `Moved ${name(i)} down. It is now ${name(i + 1)} of ${items.length}.`,
              )
            }
            aria-label={`Move ${name(i)} down`}
          >
            ↓
          </button>
        </>
      )}
      <button
        type="button"
        className={fieldStyles.small}
        disabled={items.length <= minimum}
        onClick={() =>
          act(
            lists.remove(items, i),
            { kind: "remove", at: i },
            `Removed ${name(i)}. ${items.length - 1} left.`,
          )
        }
        aria-label={`Remove ${name(i)}`}
      >
        ✕
      </button>
    </div>
  );

  return (
    <div ref={root}>
      {items.map((item, i) => (
        <ListItem key={i} index={i} label={Name(i)} path={path}>
          {beside ? (
            <div className={listStyles.beside}>
              <div>{fields(item, i)}</div>
              {controls(i)}
            </div>
          ) : (
            <>
              <div className={listStyles.head}>
                {/* Under the section's h2. */}
                {title && <h3>{title(item, i)}</h3>}
                {controls(i)}
              </div>
              {fields(item, i)}
            </>
          )}
        </ListItem>
      ))}
      <button
        type="button"
        className={cx(fieldStyles.small, listStyles.add)}
        data-list-action="add"
        onClick={() =>
          act(
            [...items, create()],
            { kind: "add", at: items.length },
            `Added ${name(items.length)}.`,
          )
        }
      >
        + {addLabel}
      </button>
      <span role="status" className={css({ srOnly: true })}>
        {message}
      </span>
    </div>
  );
}

/**
 * One item of a ListEditor: a group named by its noun and position (titles, such as "Internal
 * species", can repeat), and described
 * by the problems the validator finds with it. Focusable from script, so focus can land on it.
 */
function ListItem({
  index,
  label,
  path,
  children,
}: {
  index: number;
  label: string;
  path?: string;
  children: ReactNode;
}) {
  const { "aria-describedby": describedBy } = useIssueProps(
    path === undefined ? undefined : `${path}[${index}]`,
  );
  return (
    <div
      className={listStyles.item}
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      tabIndex={-1}
      data-list-item={index}
    >
      {children}
    </div>
  );
}
