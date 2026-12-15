import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DrashX",
    short_name: "DrashX",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#FFFFFF",
    icons: [
      { src: "/brand/dx-app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/dx-dark.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/dx-app-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/brand/dx-dark.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
