import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#020617",
          borderRadius: "40px",
          border: "4px solid rgba(16, 185, 129, 0.65)",
        }}
      >
        <svg width="144" height="144" viewBox="0 0 32 32">
          <line x1="5" y1="16" x2="27" y2="16" stroke="rgba(248,250,252,0.18)" strokeWidth="1" />
          <circle cx="16" cy="16" r="5.5" fill="none" stroke="rgba(248,250,252,0.18)" strokeWidth="1" />
          <path
            d="M7 23 L7 10 L16 18 L25 10 L25 23"
            fill="none"
            stroke="#10B981"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="18" r="3" fill="#F59E0B" stroke="#020617" strokeWidth="0.8" />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
