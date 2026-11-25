import { ImageResponse } from "next/og";

export const alt = "pastehere";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#ffffff",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <svg
            width="56"
            height="56"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              x="6"
              y="3"
              width="12"
              height="18"
              rx="2"
              stroke="#0B1220"
              strokeWidth="2"
              fill="none"
            />
            <rect
              x="9"
              y="1"
              width="6"
              height="4"
              rx="1"
              fill="#0B1220"
            />
            <line
              x1="10"
              y1="9"
              x2="14"
              y2="9"
              stroke="#0B1220"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="10"
              y1="13"
              x2="14"
              y2="13"
              stroke="#0B1220"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="10"
              y1="17"
              x2="12"
              y2="17"
              stroke="#0B1220"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <span
            style={{
              fontSize: 36,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "#0B1220",
            }}
          >
            pastehere
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 24,
          }}
        >
          <div
            style={{
              fontSize: 72,
              fontWeight: 700,
              letterSpacing: "-0.03em",
              lineHeight: 1.1,
              color: "#0B1220",
              maxWidth: 900,
            }}
          >
            one clipboard, across every device
          </div>
          <div
            style={{
              fontSize: 24,
              fontWeight: 600,
              letterSpacing: "0.15em",
              textTransform: "uppercase",
              color: "#0B1220",
            }}
          >
            Copy · Paste · Share
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
