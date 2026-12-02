import { ImageResponse } from "next/og";
import { SquareLogo } from "@/lib/brandImages";

/**
 * /logo.png: the Society's logo as a square image, for the organization in the structured data
 * (search engines want an image file at least 112 pixels square).
 */
export const dynamic = "force-static";

const SIZE = 512;

export function GET() {
  return new ImageResponse(<SquareLogo size={SIZE} />, { width: SIZE, height: SIZE });
}
