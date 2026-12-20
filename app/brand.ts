// Prototypens namn, beskrivning och färger utanför CSS: sidtitel, delningsbild, ikoner,
// manifest och statusfältet på telefonen. Skrivs av `npm run theme` (--name, --description,
// --primary med flera). Ändrar du för hand: kör npm run ikoner efteråt.
export const brand = {
  name: "Prototyp",
  description: "Klickbar prototyp byggd med Antrops prototypmall.",
  primary: "#4F5BD5",
  font: "Figtree",
  headingFont: null,
  light: {
    background: "#FFFFFF",
    foreground: "#14161D",
    muted: "#696B73",
    primary: "#4F5BD5",
    primaryForeground: "#FCFCFC",
    soft: "#EFF2FE",
    softForeground: "#3B41B9",
  },
  dark: {
    background: "#0D0E13",
    foreground: "#F3F3F5",
    muted: "#96989E",
    primary: "#5967E2",
    primaryForeground: "#FCFCFC",
    soft: "#202646",
    softForeground: "#B2C0FF",
  },
} as const
