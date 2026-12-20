// Prototypens publicerade adress, till exempel https://helsingborg.antrop.app.
// Delningsbilden, ikonerna och canonical behöver en hel adress: LinkedIn, Slack och
// WhatsApp kan inte hämta en bild från "/opengraph-image" eller från localhost.
//
// Antrops publicering (antrop-ab/.github, vercel.yml) sätter SITE_URL vid bygget, både för
// huvudlänken och för förhandslänkar. Vercels egna variabler är reserv för den som
// publicerar på annat sätt. Lokalt blir det localhost, och det är bara rätt lokalt:
// npm run ship och npm run verify -- --url larmar om en publicerad sida pekar dit.
export function siteUrl(): URL {
  const raw =
    process.env.SITE_URL ||
    process.env.VERCEL_BRANCH_URL ||
    (process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : undefined) ||
    process.env.VERCEL_URL ||
    `localhost:${process.env.PORT || 3000}`
  const withScheme = /^https?:\/\//.test(raw)
    ? raw
    : `${raw.startsWith("localhost") ? "http" : "https"}://${raw}`
  return new URL(withScheme)
}
