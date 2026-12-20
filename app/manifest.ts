import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prep Ledger",
    short_name: "Prep Ledger",
    description: "Plan meal prep, count macros, and track your daily targets.",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    background_color: "#F1F4EE",
    theme_color: "#2C6A4D",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
