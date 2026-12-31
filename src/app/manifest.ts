import type { MetadataRoute } from "next";

/** Lets phones add MiyeeSpace to the home screen with its own icon and name. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MiyeeSpace",
    short_name: "MiyeeSpace",
    description: "Workspace booking, floor maps, credits and invoices for incubators.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0057d9",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
