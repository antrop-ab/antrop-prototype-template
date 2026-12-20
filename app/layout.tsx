import type { Metadata, Viewport } from "next"

import "./globals.css"
import { brand } from "@/app/brand"
import { fontHeading, fontMono, fontSans } from "@/app/fonts"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { delningBas } from "@/lib/delning"
import { cn } from "@/lib/utils"

// Titel, beskrivning, delningsbild och ikoner. Det som syns när länken delas: se "Delning"
// i CLAUDE.md. Namn och beskrivning kommer från app/brand.ts (npm run theme), adressen från
// lib/site.ts och bilden från app/opengraph-image.tsx.
export const metadata: Metadata = {
  ...delningBas,
  // Prototyper ska inte hamna i sökmotorer. Delningsrobotarna bryr sig inte om det här.
  robots: { index: false, follow: false },
  // Ikonerna ligger i public/ och görs av npm run theme. ICO-filen har en fast storlek,
  // annars väljer Chrome den före SVG:n.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
  },
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "default" },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Statusfältet och adressfältet på telefonen följer sidans bakgrund i ljust och mörkt läge.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: brand.light.background },
    { media: "(prefers-color-scheme: dark)", color: brand.dark.background },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="sv"
      suppressHydrationWarning
      className={cn(
        fontSans.variable,
        fontMono.variable,
        fontHeading?.variable
      )}
    >
      <body>
        <ThemeProvider>
          <TooltipProvider>
            {children}
            <Toaster />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
