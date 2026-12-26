import { ImageResponse } from "next/og";

export const alt = "Longview, private long-term investment research";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Preview() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 80, background: "#0d0f11", color: "#eceae4" }}>
      <svg width="1040" height="250" viewBox="0 0 1040 250"><path d="M0 230L160 190L300 205L470 130L620 150L800 60L1040 15" fill="none" stroke="#e0a43a" strokeWidth="8" /></svg>
      <div style={{ fontSize: 96, marginTop: 40 }}>Longview</div>
      <div style={{ fontSize: 36, color: "#a9aca9" }}>Private long-term investment research</div>
    </div>, size);
}
