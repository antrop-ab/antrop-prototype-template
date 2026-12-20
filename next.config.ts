import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // next dev skriver annars in ett eget block i CLAUDE.md, vilket ger en ändrad fil
  // i varje prototyp. Samma råd står redan i CLAUDE.md under "Next.js 16".
  agentRules: false,
  // Sökmotorer ska inte indexera prototyper, inte heller bilder och filer. Delningsrobotarna
  // (LinkedIn, Slack, WhatsApp med flera) bryr sig inte om rubriken, så länken ser ändå bra ut.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ]
  },
}

export default nextConfig
