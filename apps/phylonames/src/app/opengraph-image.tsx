import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { COLORS, TREE_ASPECT, treeDataUri } from "@/lib/brandImages";

/**
 * The preview image shown when a page is shared (Open Graph and Twitter cards), for every page
 * of the site: the tree and the Society's name on the header's navy, with the clade band.
 *
 * The name is set in Gelasio italic, like the logo's Georgia italic wordmark. Gelasio is an
 * open-source serif made to match Georgia, which itself cannot be bundled; Gelasio's license
 * (SIL Open Font License, src/fonts/Gelasio-OFL.txt) allows it.
 */
export const alt = "International Society for Phylogenetic Nomenclature";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const gelasio = readFileSync(path.join(process.cwd(), "src/fonts/Gelasio-SemiBoldItalic.ttf"));
  const treeWidth = 320;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: COLORS.navy,
        color: COLORS.white,
      }}
    >
      {/* The tree and the name, centred together. */}
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 56,
          padding: "0 80px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 360,
            height: 360,
            borderRadius: 40,
            background: COLORS.white,
            flexShrink: 0,
          }}
        >
          <img src={treeDataUri()} width={treeWidth} height={treeWidth / TREE_ASPECT} alt="" />
        </div>
        <div
          style={{
            // Wide enough for the longest word ("Nomenclature") on its own line.
            maxWidth: 486,
            fontFamily: "Gelasio",
            fontSize: 68,
            fontWeight: 600,
            fontStyle: "italic",
            lineHeight: 1.15,
          }}
        >
          International Society for Phylogenetic Nomenclature
        </div>
      </div>
      {/* The three nested clades of the logo, as in the site header. */}
      <div style={{ display: "flex", height: 16 }}>
        <div style={{ flex: 1, background: COLORS.lilac }} />
        <div style={{ flex: 1, background: COLORS.orchid }} />
        <div style={{ flex: 1, background: COLORS.cyan }} />
      </div>
    </div>,
    { ...size, fonts: [{ name: "Gelasio", data: gelasio, weight: 600, style: "italic" }] },
  );
}
