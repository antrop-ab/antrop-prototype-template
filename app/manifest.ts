import type { MetadataRoute } from "next"

import { brand } from "@/app/brand"

// Gör att prototypen kan läggas på hemskärmen och öppnas i helskärm, som en app.
// Bra i användartester på telefon. Namn, beskrivning och färger kommer från app/brand.ts,
// ikonerna från public/ (npm run theme eller npm run ikoner).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.name,
    // Under ikonen får cirka 12 tecken plats. Längre namn kortas till första ordet.
    short_name: brand.name.length > 12 ? brand.name.split(" ")[0] : brand.name,
    description: brand.description,
    lang: "sv",
    start_url: "/",
    display: "standalone",
    // Startskärmen på Android: ikonen på kundens färg. Statusfältet följer sidans bakgrund,
    // så att det smälter ihop med appbaren.
    background_color: brand.light.primary,
    theme_color: brand.light.background,
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}
