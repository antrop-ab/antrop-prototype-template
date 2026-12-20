# Delning: länken ska se färdig ut

Det första kunden ser av en prototyp är ofta förhandsvisningen när länken klistras in i Teams, Slack, LinkedIn, iMessage, WhatsApp, Messenger, Discord eller ett mejl. En grå ruta med "Prototyp" säger att det här är ett utkast. En delningsbild i kundens färger, med tjänstens namn och en mening om vad den gör, säger att det är på riktigt.

Mallen gör det mesta automatiskt. Det här är vad som händer, var det bor och vad du kontrollerar.

## Vad som finns och vem som gör det

| Del | Fil | Görs av |
|---|---|---|
| Namn och beskrivning | `app/brand.ts` | `npm run theme -- --name "…" --description "…"` |
| Delningsbild 1200×630 | `app/opengraph-image.tsx` (och `twitter-image.tsx`), ritad av `delningsbild()` i `lib/delning.tsx` | Följer temat: färg, typsnitt, namn, beskrivning och adressen |
| Typsnittet i bilden | `app/_delning/fonts/*.ttf` | `npm run theme` hämtar det från Google Fonts |
| Ikoner | `public/favicon.ico` (16, 32, 48), `icon.svg` (mörkt läge), `apple-icon.png` (180, utan rundade hörn, ingen genomskinlighet), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | `npm run theme`, eller `npm run ikoner` (`--logo public/logo.svg` för kundens märke) |
| Manifest (hemskärmen på Android) | `app/manifest.ts` | Läser `app/brand.ts` |
| Adressen i taggarna | `lib/site.ts` (`metadataBase`) | `SITE_URL` sätts av publiceringen, både för huvudlänken och förhandslänkar |
| Titel, beskrivning, `openGraph`, `twitter`, `themeColor`, `appleWebApp`, ikonerna | `app/layout.tsx` (`delningBas`) | Läser `app/brand.ts` |
| Canonical och `og:url` | `export const metadata = delning({ path: "/" })` i varje sida som delas | Du, när sidan byggs |
| Inte i sökmotorer, men delas fint | `robots` noindex i layouten, `X-Robots-Tag` i `next.config.ts`, `app/robots.ts` som tillåter allt | Klart. LinkedIn och flera andra följer robots.txt, så den får aldrig säga `Disallow: /` |
| Lösenordsskyddet | `antrop-ab/.github`, `gate/` | Släpper igenom delningsbild, ikoner och manifest. Robotarna får inloggningssidan med titel, beskrivning och bild |

## När du bygger

1. **Första vyn i en ny prototyp:** sätt namn och beskrivning tillsammans med temat. Beskrivningen är en mening om vad tjänsten hjälper användaren med, i kundens ton, högst cirka 90 tecken, till exempel *"Boka tvättstugan på två tryck."* Inte *"Prototyp för bokningsflöde"*. Ta den ur *Product Purpose* i `PRODUCT.md`.
2. **En sida som delas för sig** (en inbjudan, en bokning att svara på, en dashboard för ledningen): ge den egen titel och canonical.
   ```tsx
   export const metadata = delning({ title: "Svara på inbjudan", description: "Välj en tid som passar dig.", path: "/svara" })
   ```
   Sidan får då prototypens delningsbild. Behöver den en egen bild, lägg `opengraph-image.tsx` bredvid `page.tsx` och skriv `egenBild: true` i `delning(...)` (annars vinner prototypens bild över filen):
   ```tsx
   import { delningsbild, shareImageSize } from "@/lib/delning"
   export const alt = "Svara på inbjudan"
   export const size = shareImageSize
   export const contentType = "image/png"
   export default function Image() {
     return delningsbild({ title: "Svara på inbjudan", subtitle: "Välj en tid som passar dig." })
   }
   ```
   En sida med dynamisk adress (`/inbjudan/[id]`) läser `params` som ett Promise (Next.js 16) och bygger rubriken ur samma påhittade data som sidan.
3. **Kundens logga** som ikon: lägg SVG:n i `public/` och kör `npm run theme -- --logo public/logo.svg`. Ett märke utan text fungerar bäst i 16 px. En logga med ordbild blir oläslig i fliken: be om kundens symbol.

## Regler för delningsbilden

- 1200×630 (1,91:1), PNG, under 300 kB. WhatsApp visar ofta ingen bild över 300 kB. `delningsbild()` ger cirka 40 kB.
- Rubriken ska gå att läsa när bilden är 400 px bred (en rad i Slack på telefonen). Det betyder minst cirka 54 px text i full storlek.
- Allt viktigt inom den mittersta kvadraten (630×630). Slack visar bilden som en liten kvadrat bredvid texten, och WhatsApp och iMessage beskär ibland likadant. Former i kanterna får gärna försvinna.
- Kundens färg och typsnitt, inte mallens. Inga påhittade siffror, citat eller kundlogotyper i bilden.
- Bilden har ingen mörk variant: den har sin egen bakgrund i kundens färg, så den syns lika bra i ljusa och mörka appar. Ikonen i fliken (`icon.svg`) byter färg i mörkt läge.
- Konfidentiellt innehåll hör inte hemma i delningsbilden, inte heller bakom lösenordet: bilden, titeln och beskrivningen syns för den som har länken.

## Kontrollera

- `npm run verify` och `npm run delning` kontrollerar lokalt att titel, beskrivning, delningsbild, ikoner och manifest finns och svarar rätt. `npm run delning` sparar också bilden hel, beskuren till kvadrat och liten i `screenshots/delning/`. Titta på dem och lägg dem i chatten.
- `npm run ship` stoppar om bilden eller ikonerna saknas, varnar om prototypen fortfarande heter "Prototyp", och läser den publicerade länken som Slack gör efteråt. Pekar `og:image` på localhost är det ett fel.
- Före kund: klistra in länken i [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) (fungerar också bakom lösenordet; opengraph.xyz gör det inte), och skicka den till dig själv i Slack eller Teams. Plattformarna minns en gammal förhandsvisning: LinkedIn uppdateras med Post Inspector, Slack efter ungefär en timme, eller med `?v=2` sist i länken.
