import type { MetadataRoute } from "next";

/** Makes the home-screen icon open as a full-screen app, without the browser's bar. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "White Lotus", short_name: "White Lotus", description: "Private long-term investment research.",
    start_url: "/", scope: "/", display: "standalone", background_color: "#121213", theme_color: "#121213",
    icons: [{ src: "/apple-icon", sizes: "180x180", type: "image/png" }, { src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
