---
name: delningsupplevelse
description: Använd när en webbplats, prototyp, app, landningssida, artefakt eller annan sida byggs för att publiceras, delas eller skickas som länk. Ger riktig delningsbild, ikoner och metadata så att länken ser färdig ut i Slack, Teams, LinkedIn, iMessage, WhatsApp, mejl och på hemskärmen.
---

# Delningsupplevelse

Det första mottagaren ser av en sida är ofta förhandsvisningen när länken klistras in. Gör den färdig innan länken lämnar dig: titel, en mening om vad sidan gör, en delningsbild i sidans egen stil och ikoner för flik och hemskärm. Gäller allt som publiceras, oavsett ramverk.

## Kontraktet per sida som delas

| Del | Krav |
|---|---|
| `<title>` och `og:title` | Tjänstens eller sidans namn, inte "Prototyp", "Vite App" eller "Create Next App" |
| `description` och `og:description` | En mening om vad användaren får gjort, högst cirka 155 tecken (bäst under 90) |
| `og:image` | **Absolut** https-adress, 1200×630 PNG eller JPEG, under 300 kB (WhatsApp visar ofta inget över det), `og:image:width`, `og:image:height`, `og:image:alt` |
| `og:url` och canonical | Den publicerade adressen, aldrig localhost eller en tillfällig deploy-adress |
| `og:site_name`, `og:type`, `og:locale` | Till exempel `website` och `sv_SE` |
| `twitter:card` | `summary_large_image` (X och flera andra läser den) |
| Ikoner | `favicon.ico` (16, 32, 48), `icon.svg` (gärna med mörkt läge via `prefers-color-scheme`), `apple-touch-icon` 180×180 utan genomskinlighet och utan rundade hörn, 192 och 512 PNG plus en maskable 512 med märket inom mittersta 80 % |
| Manifest | `name`, `short_name`, `theme_color`, `background_color`, ikonerna 192/512 |
| `theme-color` | Ljust och mörkt läge |

## Delningsbilden

- Rita den i sidans tema (färg, typsnitt, logga) med namnet och beskrivningen. Ingen skärmdump av en halvfärdig vy, inga påhittade siffror, citat eller kundlogotyper, inget konfidentiellt: bilden syns för alla med länken, också bakom lösenord.
- Rubriken ska gå att läsa när bilden är 400 px bred: minst cirka 54 px text i full storlek.
- Allt viktigt inom den mittersta kvadraten (630×630). WhatsApp och iMessage beskär ibland.
- En bild med egen bakgrund fungerar i både ljusa och mörka appar.

## Per stack

- **Next.js (App Router):** `metadataBase` i rotlayouten från den publicerade adressen (miljövariabel, med `VERCEL_PROJECT_PRODUCTION_URL` i produktion och `VERCEL_BRANCH_URL` annars som reserv), `title.template`, `openGraph`, `twitter`. `app/opengraph-image.tsx` med `ImageResponse` från `next/og` (Satori: bara flexbox, egna TTF-typsnitt, inga CSS-variabler). `app/manifest.ts`, `app/robots.ts`. En sidas `openGraph` ersätter layoutens helt, också bilden: sprid in basen och bilden. Läs dokumentationen i `node_modules/next/dist/docs/` för den version som används.
- **Vite eller statisk HTML:** taggarna i `index.html` med absoluta adresser, gärna insatta vid bygget ur en miljövariabel. Bilden genereras som `public/og.png` (till exempel med Playwright mot en HTML-mall eller med sharp/Satori).
- **claude.ai-artefakter:** förhandsvisningen styrs av claude.ai, inte av sidan. Sätt en tydlig `<title>`, mer går inte.

## Inte i sökmotorer men fin delning

Prototyper och interna sidor ska ha `noindex` (meta och `X-Robots-Tag`), men robots.txt får aldrig `Disallow: /`: LinkedIn och flera andra robotar följer den och visar då ingen förhandsvisning.

## Lösenordsskydd

Ett lösenordsskydd måste släppa igenom delningsbilden, ikonerna och manifestet, och ge förhandsvisningsrobotarna (Slackbot, facebookexternalhit som också används av WhatsApp och Messenger, LinkedInBot, Twitterbot, Discordbot, TelegramBot, Teams/SkypeUriPreview, iMessage via facebookexternalhit/Twitterbot) en sida med titel, beskrivning och bild. Människor får inloggningen. Skicka aldrig själva innehållet till robotarna.

## Kontrollera innan du säger klart

1. Hämta sidan som en robot: `curl -sA Slackbot <url> | grep -E 'og:|twitter:|canonical|icon'`. Inga localhost-adresser.
2. Hämta `og:image`: status 200, `content-type: image/*`, storlek under 300 kB, mått 1200×630.
3. Hämta ikonerna och manifestet: 200 och rätt typ. Apple-ikonen 180×180 utan alfa.
4. Titta på bilden hel, beskuren till kvadrat och i 400 px bredd. Lägg bilderna i svaret.
5. Mot den publicerade länken: [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) eller [opengraph.xyz](https://www.opengraph.xyz/), och skicka länken till dig själv i Slack eller Teams.
6. Plattformarna minns gamla förhandsvisningar: LinkedIn uppdateras med Post Inspector, Slack efter ungefär en timme eller med `?v=2` sist, Facebook/WhatsApp med Sharing Debugger.

Börja rapporten med det som inte gick att kontrollera (till exempel "inte provat i Teams").

## I Antrops mallar

- Prototypmallen (Next.js): `npm run theme -- --name --description` gör bild, ikoner och manifest; `npm run delning` kontrollerar och sparar förhandsvisningar; `verify` och `ship` larmar. Se `references/delning.md` i skillen `antrop-prototyp`.
- Antrops publicering (`<namn>.antrop.app`) sätter `SITE_URL` och släpper igenom robotarna förbi lösenordet.
