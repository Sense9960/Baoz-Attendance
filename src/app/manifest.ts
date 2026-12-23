import type { MetadataRoute } from "next";
import { APP_TEXT } from "@/lib/ui-text";

// Matches the light --background token in globals.css.
const BACKGROUND = "#f8f3e8";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_TEXT.name,
    short_name: "Trạng thái",
    description: APP_TEXT.description,
    lang: "vi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: BACKGROUND,
    theme_color: BACKGROUND,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
