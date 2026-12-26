import { ImageResponse } from "next/og";
import { Lotus } from "@/components/lotus";
import { NAVY } from "@/lib/lotus";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: NAVY }}><Lotus size={152} /></div>, size);
}
