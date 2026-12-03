import { useId, type SVGProps } from "react";
import { REGNUM_MARK } from "./regnumMark";

type SvgProps = Omit<SVGProps<SVGSVGElement>, "viewBox" | "children"> & {
  /** Accessible name. Pass an empty string when the logo sits beside visible text. */
  title?: string;
};

function Tree({ gradientId }: { gradientId: string }) {
  return (
    <>
      <defs>
        <linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1="152"
          y1="113.5"
          x2="287"
          y2="30"
        >
          <stop offset="0" stopColor="#b2eced" />
          <stop offset="1" stopColor="#4888ad" />
        </linearGradient>
      </defs>
      <path
        d="M197,10C347,10 347,10 272,121.5C197,233 197,233 122,121.5C47,10 47,10 197,10Z"
        fill="#9cadf7"
      />
      <path
        d="M227,15C337,15 337,15 282,94.5C227,174 227,174 172,94.5C117,15 117,15 227,15Z"
        fill="#ce84ef"
      />
      <path
        d="M257,20C327,20 327,20 292,65.5C257,111 257,111 222,65.5C187,20 187,20 257,20Z"
        fill="#b5ffff"
      />
      <g fill={`url(#${gradientId})`}>
        <path d="M187,197L97,30H117L207,197Z" />
        <path d="M216.77,140.91L157,30H177L236.77,140.91Z" />
        <path d="M246.89,85.46L217,30H237L266.89,85.46Z" />
        <path d="M176,216L277,30H297L196,216Z" />
      </g>
    </>
  );
}

function a11y(title: string, titleId: string) {
  return title
    ? ({ role: "img", "aria-labelledby": titleId } as const)
    : ({ "aria-hidden": true, focusable: "false" } as const);
}

/** The full PhyloCode logo: framed tree with the wordmark. */
export function PhyloCodeLogo({ title = "PhyloCode", ...props }: SvgProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 394 222" {...a11y(title, `${id}-title`)} {...props}>
      {title ? <title id={`${id}-title`}>{title}</title> : null}
      <path
        d="M32,0H362a32,32 0 0 1 32,32V190a32,32 0 0 1 -32,32H32a32,32 0 0 1 -32,-32V32a32,32 0 0 1 32,-32Z"
        fill="#08527b"
      />
      <path
        d="M32,6H362a26,26 0 0 1 26,26V190a26,26 0 0 1 -26,26H32a26,26 0 0 1 -26,-26V32a26,26 0 0 1 26,-26Z"
        fill="#ffffff"
      />
      <Tree gradientId={`${id}-branches`} />
      <text
        x="197"
        y="194"
        fill="#08527b"
        fontFamily="Georgia, 'Times New Roman', Times, serif"
        fontSize="72"
        fontStyle="italic"
        textAnchor="middle"
      >
        PhyloCode
      </text>
    </svg>
  );
}

/** The tree from the logo on its own, without frame or wordmark. For small sizes. */
export function CladeMark({ title = "", ...props }: SvgProps) {
  const id = useId();
  return (
    <svg viewBox="70 6 254 214" {...a11y(title, `${id}-title`)} {...props}>
      {title ? <title id={`${id}-title`}>{title}</title> : null}
      <Tree gradientId={`${id}-branches`} />
    </svg>
  );
}

/**
 * RegNum's mark (Linnaeus at a laptop), in one color: currentColor, so it takes the text color
 * around it, e.g. white in the site header and navy on a light page.
 */
export function RegNumMark({ title = "", ...props }: SvgProps) {
  const id = useId();
  return (
    <svg viewBox={REGNUM_MARK.viewBox} {...a11y(title, `${id}-title`)} {...props}>
      {title ? <title id={`${id}-title`}>{title}</title> : null}
      <path d={REGNUM_MARK.d} fill="currentColor" />
    </svg>
  );
}
