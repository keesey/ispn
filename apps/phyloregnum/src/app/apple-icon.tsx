import { ImageResponse } from "next/og";
import { SquareLogo } from "@/lib/brandImages";

/** The icon iOS uses for bookmarks on the home screen. */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<SquareLogo size={size.width} />, size);
}
