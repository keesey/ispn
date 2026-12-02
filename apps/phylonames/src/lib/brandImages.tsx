import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Pieces for the generated images (logo.png, apple-icon, social previews): the tree from the
 * logo, read from app/icon.svg so it is drawn in one place.
 */
export function treeDataUri(): string {
  const svg = readFileSync(path.join(process.cwd(), "src/app/icon.svg"));
  return `data:image/svg+xml;base64,${svg.toString("base64")}`;
}

/** The tree's proportions (its viewBox is 254 × 214). */
export const TREE_ASPECT = 254 / 214;

export const COLORS = {
  navy: "#04293d",
  blue: "#08527b",
  aqua: "#b2eced",
  lilac: "#9cadf7",
  orchid: "#ce84ef",
  cyan: "#b5ffff",
  white: "#ffffff",
};

/** The tree, centred on white in a square, with room around it. */
export function SquareLogo({ size }: { size: number }) {
  const width = size * 0.78;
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
      <img src={treeDataUri()} width={width} height={width / TREE_ASPECT} alt="" />
    </div>
  );
}
