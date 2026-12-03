import { ImageResponse } from "next/og";
import { CladeBand, COLORS, gelasio, MARK_ASPECT, markDataUri } from "@/lib/brandImages";
import { findRecord, isUnpublished } from "@/lib/records";

/**
 * A record's preview image when it is shared: the name in Gelasio italic, its status and
 * definition type, and its registration number, under RegNum's mark.
 */
export const alt = "A clade name registered in RegNum";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Props = { params: Promise<{ key: string; name: string }> };

const STATUS = { new: "New clade name", converted: "Converted clade name" } as const;

export default async function RecordImage({ params }: Props) {
  const { key } = await params;
  const record = /^\d+$/.test(key) ? findRecord(Number(key)) : undefined;
  const name = record?.name ?? "RegNum";
  // As large as fits on one line (1040 pixels): Gelasio semibold italic averages about 0.62 em
  // per character, more for capitals and m's, so this leaves a little room.
  const fontSize = Math.min(150, Math.floor(1040 / (name.length * 0.62)));
  const details = [record?.status && STATUS[record.status], record?.definitionType]
    .filter(Boolean)
    .join(" · ");
  const markHeight = 64;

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
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 80px 64px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <img
            src={markDataUri(COLORS.white)}
            width={markHeight * MARK_ASPECT}
            height={markHeight}
            alt=""
          />
          <div
            style={{ fontFamily: "Gelasio", fontSize: 44, fontStyle: "italic", fontWeight: 600 }}
          >
            RegNum
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              fontFamily: "Gelasio",
              fontSize,
              fontStyle: "italic",
              fontWeight: 600,
              lineHeight: 1.1,
            }}
          >
            {name}
          </div>
          {details && <div style={{ fontSize: 36, color: COLORS.aqua }}>{details}</div>}
        </div>
        {record && (
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            {isUnpublished(record) && (
              // The warning colors of the "Not yet published" badge on the page.
              <div
                style={{
                  padding: "4px 18px",
                  borderRadius: 999,
                  background: "#fff4c2",
                  border: "2px solid #e0a800",
                  color: "#6b4a00",
                  fontSize: 28,
                }}
              >
                Not yet published
              </div>
            )}
            <div style={{ fontSize: 32, color: COLORS.aqua }}>
              {`Registration number ${record.number}`}
            </div>
          </div>
        )}
      </div>
      <CladeBand />
    </div>,
    { ...size, fonts: [gelasio()] },
  );
}
