import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai"

import { isGatewayConfigured, model } from "@/lib/ai"

// Chattar kan ta tid. Vercel Functions tillåter upp till 300 sekunder.
export const maxDuration = 60

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json()

  // Utan AI Gateway (lokalt, i molnet): ett exempelsvar som gränssnittet märker med en Badge.
  if (!isGatewayConfigured()) {
    return createUIMessageStreamResponse({
      stream: createUIMessageStream({
        execute: ({ writer }) => {
          writer.write({ type: "start", messageMetadata: { example: true } })
          writer.write({ type: "text-start", id: "example" })
          writer.write({
            type: "text-delta",
            id: "example",
            delta: "Här visas AI:ns svar. På den publicerade länken svarar en riktig modell.",
          })
          writer.write({ type: "text-end", id: "example" })
          writer.write({ type: "finish" })
        },
      }),
    })
  }

  const result = streamText({
    model: await model(),
    system:
      "Du är en hjälpsam assistent i en klickbar prototyp. Svara kort, konkret och på svenska om användaren skriver på svenska.",
    messages: await convertToModelMessages(messages),
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  })
}
