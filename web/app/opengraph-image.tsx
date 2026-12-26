import { ImageResponse } from "next/og";

export const alt = "Longview, private long-term investment research";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Preview() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-start", padding: 80, background: "#121213", color: "#f0efec" }}>
      <svg width="1200" height="260" viewBox="0 0 1440 312" style={{ position: "absolute", left: 0, bottom: 0 }}><path d="M0 60C120 80 200 0 320 8S500 86 620 56 800 10 920 20 1100 64 1220 40 1380 10 1440 20V312H0Z" fill="#1b2733" /><path d="M0 150C140 112 240 138 360 108S560 26 680 46 880 142 1010 120 1240 46 1440 94V312H0Z" fill="#1b3146" /></svg>
      <div style={{ fontSize: 96, marginTop: 0 }}>Longview</div>
      <div style={{ fontSize: 36, color: "#a9a9ae" }}>Private long-term investment research</div>
    </div>, size);
}
