import { ImageResponse } from "next/og";
import { CladeBand, COLORS, gelasio, MARK_ASPECT, markDataUri } from "@/lib/brandImages";

/**
 * The preview image shown when a page is shared (Open Graph and Twitter cards): RegNum's mark in
 * white and the name in Gelasio italic on the header's navy, with the clade band. Record pages
 * have their own (names/[key]/[name]/opengraph-image.tsx).
 */
export const alt = "RegNum";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const markHeight = 340;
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
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 72,
        }}
      >
        <img
          src={markDataUri(COLORS.white)}
          width={markHeight * MARK_ASPECT}
          height={markHeight}
          alt=""
        />
        <div style={{ fontFamily: "Gelasio", fontSize: 150, fontWeight: 600, fontStyle: "italic" }}>
          RegNum
        </div>
      </div>
      <CladeBand />
    </div>,
    { ...size, fonts: [gelasio()] },
  );
}
