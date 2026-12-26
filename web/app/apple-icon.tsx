import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1a1a1c" }}>
      <svg width="150" height="150" viewBox="0 0 32 32"><path d="M2 22C6 20 9 8 14 8s7 9 10 9 4-2 6-2v13H2Z" fill="#c9803a" /><path d="M2 26c5 0 8-8 13-8s8 5 15 2v8H2Z" fill="#86bff5" /></svg>
    </div>, size);
}
