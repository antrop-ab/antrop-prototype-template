import { brand } from "@/app/brand"
import { delningsbild, shareImageSize } from "@/lib/delning"

// Delningsbilden när prototypens länk delas: kundens färg, typsnitt, namn och beskrivning
// från app/brand.ts (npm run theme). Visas på /opengraph-image. En sida som delas för sig
// kan få en egen: lägg en opengraph-image.tsx bredvid sidans page.tsx (se CLAUDE.md, "Delning").
export const alt = `${brand.name}: ${brand.description}`
export const size = shareImageSize
export const contentType = "image/png"

export default function Image() {
  return delningsbild({ title: brand.name, subtitle: brand.description })
}
