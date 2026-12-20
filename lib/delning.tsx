import { readFile } from "node:fs/promises"
import { join } from "node:path"

import type { Metadata } from "next"
import { ImageResponse } from "next/og"

import { brand } from "@/app/brand"
import { siteUrl } from "@/lib/site"

// Delning: det som syns när prototypens länk klistras in i LinkedIn, Slack, Teams,
// iMessage, WhatsApp, Messenger, Discord eller ett mejl. Se "Delning" i CLAUDE.md.
//
//   export const metadata = delning({ title: "Boka tid", description: "...", path: "/boka" })
//
// i en page.tsx ger sidan egen titel, beskrivning och canonical, och prototypens delningsbild.
// Egen delningsbild: lägg en opengraph-image.tsx bredvid sidan som returnerar
// delningsbild({ title: "Boka tid" }), och skriv egenBild: true i delning(...).

export const shareImageSize = { width: 1200, height: 630 }

// Delningsrobotarna läser språket härifrån. Byt till en_US om prototypen är på engelska.
const locale = "sv_SE"

/**
 * Metadata för en sida som delas för sig: titel, beskrivning, canonical och og:url.
 * Utan title blir det prototypens namn (startsidan). Titeln får namnet efter sig i
 * fliken ("Boka tid · Namn"), men inte i delningen, där namnet redan syns som og:site_name.
 */
export function delning({
  title,
  description,
  path,
  egenBild = false,
}: {
  title?: string
  description?: string
  path: string
  /** true när sidan har en egen opengraph-image.tsx bredvid sig. */
  egenBild?: boolean
}): Metadata {
  const text = description ?? brand.description
  const shared = title ?? brand.name
  // openGraph här ersätter layoutens helt, också bilden från app/opengraph-image.tsx. Utan
  // images blir sidan utan delningsbild. Har sidan en egen bildfil får nyckeln inte finnas,
  // annars vinner den här över filen.
  const images = egenBild
    ? {}
    : {
        images: [
          {
            url: "/opengraph-image",
            ...shareImageSize,
            alt: `${brand.name}: ${brand.description}`,
          },
        ],
      }
  return {
    title: title ?? { absolute: brand.name },
    description: text,
    alternates: { canonical: path },
    // Next.js slår inte ihop openGraph med layoutens, så de gemensamma fälten upprepas här.
    openGraph: {
      type: "website",
      siteName: brand.name,
      locale,
      title: shared,
      description: text,
      url: path,
      ...images,
    },
    twitter: {
      card: "summary_large_image",
      title: shared,
      description: text,
      ...images,
    },
  }
}

/** Gemensamt för hela prototypen, används i app/layout.tsx. */
export const delningBas: Metadata = {
  metadataBase: siteUrl(),
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: brand.description,
  applicationName: brand.name,
  openGraph: {
    type: "website",
    siteName: brand.name,
    locale,
    title: brand.name,
    description: brand.description,
  },
  twitter: {
    card: "summary_large_image",
    title: brand.name,
    description: brand.description,
  },
}

const fontSlug = (family: string) =>
  family
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")

async function fonts() {
  const family = brand.headingFont || brand.font
  const dir = join(process.cwd(), "app/_delning/fonts")
  const load = async (weight: 400 | 700) => {
    try {
      return {
        name: family,
        data: await readFile(join(dir, `${fontSlug(family)}-${weight}.ttf`)),
        weight,
        style: "normal" as const,
      }
    } catch {
      return null
    }
  }
  // Saknas filerna (npm run theme hämtar dem) används next/og:s eget typsnitt.
  return (await Promise.all([load(400), load(700)])).filter((f) => f !== null)
}

/**
 * Delningsbilden, 1200×630, i kundens färger och typsnitt. Rubriken står mitt i bilden
 * och är stor nog att läsas i en liten förhandsvisning. WhatsApp och iMessage beskär
 * ibland till en kvadrat, så allt viktigt ligger inom den mittersta kvadraten (630×630).
 */
export async function delningsbild({
  title,
  subtitle,
}: {
  title: string
  subtitle?: string
}) {
  const c = brand.light
  const host = siteUrl().host
  const size = title.length > 48 ? 54 : title.length > 28 ? 64 : 76
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: c.primary,
        color: c.primaryForeground,
        fontFamily: brand.headingFont || brand.font,
        position: "relative",
      }}
    >
      {/* Former i kanten, utanför den mittersta kvadraten: får gärna beskäras bort. */}
      <div
        style={{
          position: "absolute",
          left: -180,
          top: -140,
          width: 460,
          height: 460,
          borderRadius: 9999,
          background: c.primaryForeground,
          opacity: 0.08,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: -160,
          bottom: -200,
          width: 520,
          height: 520,
          borderRadius: 9999,
          background: c.primaryForeground,
          opacity: 0.08,
        }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: 600,
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 30,
            fontWeight: 700,
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 12,
              background: c.primaryForeground,
              color: c.primary,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 32,
              fontWeight: 700,
            }}
          >
            {brand.name.charAt(0).toUpperCase()}
          </div>
          {title === brand.name ? null : <span>{brand.name}</span>}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 32,
            fontSize: size,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: -1,
          }}
        >
          {title}
        </div>
        {subtitle ? (
          <div
            style={{
              display: "flex",
              marginTop: 24,
              fontSize: 30,
              lineHeight: 1.3,
              opacity: 0.88,
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 40,
          display: "flex",
          fontSize: 24,
          opacity: 0.8,
        }}
      >
        {host}
      </div>
    </div>,
    { ...shareImageSize, fonts: await fonts() }
  )
}
