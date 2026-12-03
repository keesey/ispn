import { readFileSync } from "node:fs";
import path from "node:path";
import { REGNUM_MARK, regNumMarkSvg } from "@ispn/ui";

/**
 * Pieces for the generated images (logo.png, apple-icon, social previews): RegNum's mark in one
 * color, and the font for names. Gelasio is an open-source serif made to match Georgia, the
 * logo's wordmark face; its license (SIL Open Font License, src/fonts/Gelasio-OFL.txt) allows
 * bundling it.
 */
export const COLORS = {
  navy: "#04293d",
  aqua: "#b2eced",
  lilac: "#9cadf7",
  orchid: "#ce84ef",
  cyan: "#b5ffff",
  white: "#ffffff",
};

export const MARK_ASPECT = REGNUM_MARK.width / REGNUM_MARK.height;

export function markDataUri(color: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(regNumMarkSvg(color)).toString("base64")}`;
}

export function gelasio() {
  return {
    name: "Gelasio",
    data: readFileSync(path.join(process.cwd(), "src/fonts/Gelasio-SemiBoldItalic.ttf")),
    weight: 600 as const,
    style: "italic" as const,
  };
}

/** The mark in navy, centred on white in a square, with room around it. */
export function SquareLogo({ size }: { size: number }) {
  const height = size * 0.78;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: COLORS.white,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by ImageResponse, not a page */}
      <img src={markDataUri(COLORS.navy)} width={height * MARK_ASPECT} height={height} alt="" />
    </div>
  );
}

/** The three nested clades of the PhyloCode logo, as in the site header. */
export function CladeBand() {
  return (
    <div style={{ display: "flex", height: 16 }}>
      <div style={{ flex: 1, background: COLORS.lilac }} />
      <div style={{ flex: 1, background: COLORS.orchid }} />
      <div style={{ flex: 1, background: COLORS.cyan }} />
    </div>
  );
}
