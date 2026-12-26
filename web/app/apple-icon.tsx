import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0d0f11" }}>
      <svg width="140" height="140" viewBox="0 0 32 32"><path d="M8 6v20h17" fill="none" stroke="#eceae4" strokeWidth="3" /><path d="M12 20l5-5 3 2 6-8" fill="none" stroke="#e0a43a" strokeWidth="3" /></svg>
    </div>, size);
}
