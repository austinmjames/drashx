import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DrashX",
    short_name: "DrashX",
    description: "A workspace for scripture, commentary, and bookmaking.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    icons: [
      { src: "/brand/dx-app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/dx-app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
