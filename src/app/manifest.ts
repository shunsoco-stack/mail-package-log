import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "郵便・宅配物の受領簿（とどけカウンター）",
    short_name: "とどけカウンター",
    description: "郵便・宅配物の受領から手渡しまでを記録する受領簿",
    lang: "ja",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f7ef",
    theme_color: "#183c34",
    icons: [
      { src: "/pwa-192.png", sizes: "192x192", type: "image/png" },
      { src: "/pwa-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
