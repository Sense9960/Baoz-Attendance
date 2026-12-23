import type { MetadataRoute } from "next";
import { APP_TEXT } from "@/lib/ui-text";

// A route handler instead of app/manifest.ts: that convention injects its own
// <link rel="manifest"> without crossorigin, so Cloudflare Access would 302 it.
// The only link is the one in app/layout.tsx.
export const dynamic = "force-static";

// Matches the light --background token in globals.css.
const BACKGROUND = "#f8f3e8";

export function GET() {
  const manifest: MetadataRoute.Manifest = {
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
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}
