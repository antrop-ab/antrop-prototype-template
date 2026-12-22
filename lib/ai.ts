// Modeller för AI-funktioner i prototypen. Anropen går via Vercel AI Gateway:
// på Vercel autentiseras de automatiskt (OIDC), lokalt via `npm run env`.
//
// Inga versionsnummer här: funktionerna slår upp den senaste versionen i AI Gateways
// modellista, så prototypen följer med när Anthropic släpper en ny modell.
//
//   model: await model()         Sonnet, standard
//   model: await fastModel()     Haiku, snabb och billig: sammanfattningar, klassning, förslag
//   model: await strongModel()   Opus, svåra uppgifter: långa analyser, resonemang i flera steg
//
// Ska en prototyp stå still på en viss modell (till exempel under ett användartest):
// sätt AI_MODEL, AI_FAST_MODEL eller AI_STRONG_MODEL till ett namn ur listan.
export const model = async () => process.env.AI_MODEL || latestClaude("sonnet")
export const fastModel = async () => process.env.AI_FAST_MODEL || latestClaude("haiku")
export const strongModel = async () => process.env.AI_STRONG_MODEL || latestClaude("opus")

type GatewayModel = { id: string; released?: number }

/** Senast släppta modellen i en Claude-familj, till exempel "anthropic/claude-sonnet-<version>". */
async function latestClaude(family: "sonnet" | "haiku" | "opus"): Promise<string> {
  // Öppen lista, ingen nyckel behövs. Next.js sparar svaret ett dygn.
  const response = await fetch("https://ai-gateway.vercel.sh/v1/models", {
    next: { revalidate: 86_400 },
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`AI Gateways modellista svarade ${response.status}`)
  const { data }: { data: GatewayModel[] } = await response.json()
  // Bara "claude-<familj>-<version>": inte varianter som -batch och -fast.
  const versions = data.filter((m) => new RegExp(`^anthropic/claude-${family}-[\\d.]+$`).test(m.id))
  if (versions.length === 0) throw new Error(`Hittade ingen Claude-modell i familjen ${family}`)
  return versions.reduce((a, b) => ((b.released ?? 0) > (a.released ?? 0) ? b : a)).id
}

/**
 * Finns en nyckel till AI Gateway? På Vercel alltid (OIDC), lokalt efter `npm run env`.
 * Använd på servern för att visa ett tydligt märkt exempelsvar i stället för ett fel,
 * så att AI-vyer går att visa och skärmdumpa innan prototypen är kopplad.
 */
export function isGatewayConfigured() {
  return Boolean(process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL)
}
