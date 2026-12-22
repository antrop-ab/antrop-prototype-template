# AI-funktioner

Mallen har AI SDK (`ai`, `@ai-sdk/react`), AI Elements och Vercel AI Gateway. Ett fungerande exempel finns i `app/exempel/chatt/page.tsx` och `app/api/chat/route.ts`.

**API:et ändras ofta.** Läs `node_modules/ai/docs/` (till exempel `04-ai-sdk-ui` för `useChat` och `03-ai-sdk-core` för `generateText`) innan du skriver ny AI-kod.

## Modeller och nycklar

- **Alltid senaste versionen, inga versionsnummer i koden.** `lib/ai.ts` slår upp den i AI Gateways modellista (sparas ett dygn): `await model()` ger Sonnet (standard), `await fastModel()` Haiku (snabbt och billigt) och `await strongModel()` Opus (svåra uppgifter, dyrast).
- **Lås modellen när svaren måste vara jämförbara**, till exempel under en omgång användartester: `AI_MODEL`, `AI_FAST_MODEL` eller `AI_STRONG_MODEL` (på den publicerade länken som hemligheten `ENV_AI_MODEL` och så vidare). Namnen, även från andra leverantörer, står på https://vercel.com/ai-gateway/models.
- **Modellerna tänker innan de svarar**, och det räknas mot `maxOutputTokens`. Sätt gränsen med marginal (minst 4 000), annars kan svaret klippas eller bli tomt.
- **Nycklar:** på den publicerade länken autentiseras AI Gateway automatiskt (OIDC, Antrops gemensamma Vercel), så riktig AI fungerar där utan nyckel. Lokalt visar routen exempelsvaret, eftersom ingen behöver vara inloggad på Vercel. Den som har ett eget Vercel-konto med projektet kan hämta en token med `npm run vercel:link` och `npm run env`. Be aldrig om en API-nyckel i chatten och skriv aldrig nycklar i koden.
- Får du felet att AI Gateway saknar behörighet på den publicerade länken: be den som förvaltar Antrops Vercel kontrollera att AI Gateway är aktiverat för teamet.

## Vanliga mönster i prototyper

| Behov | Hur |
|---|---|
| Chatt eller assistent | `useChat` + `streamText` + AI Elements (`Conversation`, `Message`, `PromptInput`) |
| Fylla i ett formulär från fritext | `generateText` med `output` och ett zod-schema, i en server action eller route |
| Förslag medan man skriver | `fastModel()`, kort prompt, debounce 300 ms |
| Sammanfatta eller omformulera | `streamText` och `MessageResponse` för att visa markdown medan den strömmar |
| Klassa eller sortera | `generateText` med `output` som enum |
| Verktyg (hämta data, räkna) | `tool()` med zod-schema, visa anropet med `Tool` från AI Elements |
| Visa resonemang | `Reasoning` med `sendReasoning: true` på serversidan |

Strukturerade svar (kolla exakt API i `node_modules/ai/docs/`):

```ts
import { generateText, Output } from "ai"
import { z } from "zod"
import { fastModel } from "@/lib/ai"

const { output } = await generateText({
  model: await fastModel(),
  output: Output.object({
    schema: z.object({
      kategori: z.enum(["faktura", "leverans", "reklamation", "övrigt"]),
      sammanfattning: z.string(),
    }),
  }),
  prompt: `Klassa ärendet: ${text}`,
})
```

**Felet `AI_NoObjectGeneratedError`** ("could not parse") betyder oftast att svaret klipptes, inte att modellen svarade fel. Svenska tar fler tokens än engelska: höj `maxOutputTokens`. Skicka inte med `temperature` till nyare Claude-modeller: det stöds inte och ger bara en varning i loggen.

## Design av AI-funktioner

- **Visa att något händer** direkt: `Shimmer` eller `Loader` inom 100 ms, strömma texten.
- **Låt användaren avbryta** (`stop` från `useChat`, knappen i `PromptInputSubmit`).
- **Förslag i tomt läge** (`Suggestions`) sänker tröskeln.
- **Säg vad AI:n gjort** och låt användaren rätta: redigerbara fält i stället för färdiga beslut.
- **Källor** (`Sources`, `InlineCitation`) när svaret bygger på dokument.
- **Fel** i klartext med en väg framåt: "Svaret tog för lång tid. Försök igen."

## Innan Vercel är kopplat

Tidigt i ett projekt finns ofta ingen koppling till Vercel, och då svarar inte AI Gateway. Bygg funktionen på riktigt ändå, men låt routen falla tillbaka på ett exempelsvar:

```ts
import { isGatewayConfigured } from "@/lib/ai"

if (!isGatewayConfigured()) {
  return Response.json({ ...exempelsvar(text), example: true })
}
```

Gör exempelsvaret förutsägbart (till exempel utifrån nyckelord i texten) och visa det tydligt i gränssnittet med en `Badge`: "Exempelsvar, AI är inte kopplad". På den publicerade länken används riktig AI automatiskt, utan kodändring.

## Utan riktig AI

Ska prototypen bara *visa* en AI-upplevelse (till exempel i ett användartest där svaren måste vara förutsägbara): skriv färdiga svar i `data/` och strömma dem med en timer. Säg det till Antroparen, så att ingen tror att det är riktig AI.

## Kostnad

AI Gateway debiterar per anrop på Vercel-teamets konto. Prototyper kostar oftast några kronor, men en öppen länk med en chatt kan missbrukas. Begränsa längden (`maxOutputTokens`) och fråga Antroparen innan en publik chatt publiceras.

**På Vercel är AI Gateway alltid kopplad**, så `isGatewayConfigured()` är sann för alla som har länken. Startar en knapp dyra körningar (långa analyser, många anrop, bilder): låt dem kräva en miljövariabel (till exempel hemligheten `ENV_LIVE_AI` med värdet `1`) och visa exempelsvaret annars. Sätt också en kostnadsgräns för teamet i AI Gateway på vercel.com.

## Egen nyckel i stället för AI Gateway

Mallen går via AI Gateway och behöver ingen egen nyckel. Använder en prototyp ändå en egen Anthropic-nyckel: ge den ett annat namn än `ANTHROPIC_API_KEY` (till exempel `PROTOTYP_ANTHROPIC_KEY`) och läs det namnet i koden. Claude Code tömmer `ANTHROPIC_API_KEY` i sitt skal, särskilt i molnet, så tester av AI-funktionerna faller annars på en saknad nyckel.

```bash
npm install @ai-sdk/anthropic
gh secret set ENV_PROTOTYP_ANTHROPIC_KEY -R antrop-ab/<repo>   # Antroparen klistrar in nyckeln själv
# Lokalt: lägg PROTOTYP_ANTHROPIC_KEY i .env.local
```

```ts
// app/api/<namn>/route.ts
import { createAnthropic } from "@ai-sdk/anthropic"
import { generateText } from "ai"
import { model } from "@/lib/ai"

const key = process.env.PROTOTYP_ANTHROPIC_KEY
const anthropic = key ? createAnthropic({ apiKey: key }) : null

export async function POST(req: Request) {
  const { prompt } = await req.json()
  if (!anthropic) {
    return Response.json({ text: "Exempelsvar, AI är inte kopplad.", example: true })
  }
  // "anthropic/claude-sonnet-X.Y" i AI Gateway heter "claude-sonnet-X-Y" hos Anthropic.
  const id = (await model()).replace("anthropic/", "").replaceAll(".", "-")
  const { text } = await generateText({ model: anthropic(id), prompt, maxOutputTokens: 4000 })
  return Response.json({ text })
}
```

Kolla aktuellt API i `node_modules/@ai-sdk/anthropic/` och `node_modules/ai/docs/`. I molnet läses en ny miljövariabel in först i nästa tråd.
