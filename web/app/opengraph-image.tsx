import { ImageResponse } from "next/og";
import { Lotus } from "@/components/lotus";

export const alt = "White Lotus, private long-term investment research";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Preview() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", padding: 80, background: "#121213", color: "#f0efec" }}>
      <Lotus size={380} />
      <div style={{ display: "flex", flexDirection: "column", marginLeft: 70 }}><div style={{ fontSize: 92 }}>White Lotus</div><div style={{ fontSize: 32, color: "#a9a9ae" }}>Private long-term investment research</div></div>
    </div>, size);
}
