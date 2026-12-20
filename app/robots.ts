import type { MetadataRoute } from "next"

// Prototyper ska inte hamna i sökmotorer, men länken ska ändå se bra ut när den delas.
// Därför stoppar robots.txt ingenting: LinkedIn, Slack och flera andra delningsrobotar
// följer robots.txt och visar ingen förhandsvisning av en sida de inte får läsa.
// Att sidan inte indexeras sköts i stället av noindex i app/layout.tsx och av rubriken
// X-Robots-Tag i next.config.ts, som sökmotorer följer men delningsrobotar inte bryr sig om.
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/" }] }
}
