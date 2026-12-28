import { ImageResponse } from "next/og";

export const alt = "Roost — A place to land, with people who fit.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#faf1e3",
          color: "#2b1512",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ height: 18, background: "#7c1d22", display: "flex" }} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            padding: "52px 72px 48px",
            flex: 1,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
            }}
          >
            <div style={{ display: "flex", fontSize: 58, fontWeight: 700, color: "#7c1d22" }}>
              roost<span style={{ color: "#e86a17" }}>.</span>
            </div>
            <svg width="170" height="128" viewBox="0 0 40 32">
              <path d="M6 15 20 5l14 10" fill="none" stroke="#7c1d22" strokeWidth="3.4" strokeLinecap="square" />
              <circle cx="24" cy="17" r="3.6" fill="#e86a17" />
              <path d="M27 16l5 1.6-5 1.8z" fill="#e86a17" />
              <path d="M13 26c1.6-5.4 7-7.6 12-5.2L22.4 26z" fill="#e86a17" />
              <rect x="9" y="27" width="22" height="2.6" fill="#7c1d22" />
            </svg>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 92,
              lineHeight: 1.04,
              fontWeight: 700,
              marginTop: 18,
            }}
          >
            <span>A place to land,</span>
            <span>
              with people who fit<span style={{ color: "#e86a17" }}>.</span>
            </span>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 34,
              lineHeight: 1.35,
              color: "#5b3a34",
              marginTop: 30,
              maxWidth: 900,
            }}
          >
            Rooms and roommates ranked by true weekly cost, commute, household fit and freshness.
          </div>
          <div
            style={{
              display: "flex",
              marginTop: "auto",
              borderTop: "3px solid #7c1d22",
              paddingTop: 22,
              fontSize: 25,
              letterSpacing: 2,
              color: "#7c1d22",
              fontFamily: "monospace",
            }}
          >
            1550 ROOMS · MELBOURNE SYDNEY BRISBANE PERTH ADELAIDE&nbsp;&nbsp;·&nbsp;&nbsp;CHECKED 27–28 DEC&nbsp;&nbsp;·&nbsp;&nbsp;PUBLIC DEMO
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
