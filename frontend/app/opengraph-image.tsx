import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "MeshMat — Tactical Intelligence & Match Simulator";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0B0D10",
          color: "#F8FAFC",
          padding: "64px 72px",
          position: "relative",
          overflow: "hidden",
          fontFamily: "sans-serif",
        }}
      >
        {/* Subtle emerald & slate tactical pitch backdrop */}
        <svg
          width="1200"
          height="630"
          viewBox="0 0 1200 630"
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0.95,
          }}
        >
          <defs>
            <radialGradient id="ogGlow" cx="78%" cy="48%" r="58%">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0B0D10" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="630" fill="url(#ogGlow)" />
          {/* Chalk pitch geometry */}
          <rect
            x="560"
            y="56"
            width="584"
            height="518"
            rx="16"
            fill="none"
            stroke="rgba(248, 250, 252, 0.12)"
            strokeWidth="2"
          />
          <line
            x1="852"
            y1="56"
            x2="852"
            y2="574"
            stroke="rgba(248, 250, 252, 0.1)"
            strokeWidth="2"
          />
          <circle
            cx="852"
            cy="315"
            r="84"
            fill="none"
            stroke="rgba(248, 250, 252, 0.12)"
            strokeWidth="2"
          />
          <rect
            x="1030"
            y="185"
            width="114"
            height="260"
            fill="none"
            stroke="rgba(248, 250, 252, 0.12)"
            strokeWidth="2"
          />
          {/* Passing lanes & tactical nodes */}
          <path
            d="M 675 315 L 820 205 L 985 255"
            fill="none"
            stroke="#10B981"
            strokeWidth="3"
            strokeDasharray="8 7"
            opacity="0.7"
          />
          <path
            d="M 675 315 L 835 425 L 1015 365"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeDasharray="6 6"
            opacity="0.55"
          />
          <circle cx="675" cy="315" r="10" fill="#10B981" />
          <circle cx="820" cy="205" r="9" fill="#10B981" />
          <circle cx="835" cy="425" r="9" fill="#38BDF8" />
          <circle cx="985" cy="255" r="11" fill="#F59E0B" />
          <circle cx="1015" cy="365" r="8" fill="#F8FAFC" opacity="0.85" />
        </svg>

        {/* Top Lockup */}
        <div style={{ display: "flex", alignItems: "center", gap: "18px", position: "relative" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "14px",
              backgroundColor: "#020617",
              border: "2px solid rgba(16, 185, 129, 0.7)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="34" height="34" viewBox="0 0 32 32">
              <path
                d="M7 23 L7 10 L16 18 L25 10 L25 23"
                fill="none"
                stroke="#10B981"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="18" r="3" fill="#F59E0B" />
            </svg>
          </div>
          <span
            style={{
              fontSize: "28px",
              fontWeight: 800,
              letterSpacing: "-0.02em",
              color: "#F8FAFC",
            }}
          >
            MeshMat
          </span>
        </div>

        {/* Main Title & Tagline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            maxWidth: "650px",
            position: "relative",
          }}
        >
          <div
            style={{
              fontSize: "54px",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              color: "#F8FAFC",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span>Tactical Intelligence</span>
            <span style={{ color: "#10B981" }}>&amp; Match Simulator</span>
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.4,
              color: "#94A3B8",
              display: "flex",
            }}
          >
            Build your squad, trace connected pitch patterns, and simulate every passing lane.
          </div>
        </div>

        {/* Bottom Institutional Pills */}
        <div style={{ display: "flex", alignItems: "center", gap: "14px", position: "relative" }}>
          <div
            style={{
              display: "flex",
              padding: "10px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              backgroundColor: "rgba(15, 20, 27, 0.85)",
              color: "#E2E8F0",
              fontSize: "17px",
              fontWeight: 600,
            }}
          >
            Squad Board
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              backgroundColor: "rgba(15, 20, 27, 0.85)",
              color: "#E2E8F0",
              fontSize: "17px",
              fontWeight: 600,
            }}
          >
            Match Simulator
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              backgroundColor: "rgba(15, 20, 27, 0.85)",
              color: "#E2E8F0",
              fontSize: "17px",
              fontWeight: 600,
            }}
          >
            Training Ground
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
