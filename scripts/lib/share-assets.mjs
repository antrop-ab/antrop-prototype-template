// Ikoner och typsnitt för delning, gjorda ur kundens tema (app/brand.ts).
// Används av npm run theme och npm run ikoner. Ingen tjänst eller nyckel behövs:
// typsnittet hämtas från Google Fonts en gång och sparas i app/_delning/fonts/.
//
// Filerna som skrivs (alla i public/, deklarerade i app/layout.tsx):
//   favicon.ico            16, 32 och 48 px, för äldre webbläsare, Windows och Google Sök
//   icon.svg               fliken i moderna webbläsare, byter färg i mörkt läge
//   apple-icon.png         180 px, hel yta utan rundade hörn (iOS rundar själv), ingen genomskinlighet
//   icon-192.png, icon-512.png  Android och "installera app" (manifest, purpose any)
//   icon-maskable-512.png  Android med adaptiva ikoner: märket inom mittersta 80 %
//
// Märket är namnets första bokstav i rubriktypsnittet, eller kundens logga (--logo fil.svg).

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const FONT_DIR = "app/_delning/fonts";

/** Hämtar typsnittet som TTF (400 och 700) från Google Fonts. Returnerar sökvägarna eller null. */
export async function downloadFont(family) {
  mkdirSync(FONT_DIR, { recursive: true });
  const file = (w) => join(FONT_DIR, `${slugFont(family)}-${w}.ttf`);
  // Ett tidigare typsnitt tas bort, så att det inte följer med i varje bygge i onödan.
  for (const f of readdirSync(FONT_DIR)) if (f.endsWith(".ttf") && !f.startsWith(`${slugFont(family)}-`)) rmSync(join(FONT_DIR, f));
  if (existsSync(file(400)) && existsSync(file(700))) return { regular: file(400), bold: file(700) };
  try {
    // En gammal webbläsare får TTF, som Satori (next/og) och opentype.js kan läsa. WOFF2 kan de inte.
    const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@400;700`;
    const res = await fetch(cssUrl, { headers: { "User-Agent": "Mozilla/4.0" }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Google Fonts svarade ${res.status}`);
    const css = await res.text();
    const urls = {};
    for (const block of css.split("@font-face").slice(1)) {
      const weight = /font-weight:\s*(\d+)/.exec(block)?.[1];
      const url = /url\((https:[^)]+\.ttf)\)/.exec(block)?.[1];
      if (weight && url) urls[weight] = url;
    }
    if (!urls[400] && !urls[700]) throw new Error("fick ingen TTF");
    for (const w of [400, 700]) {
      const url = urls[w] ?? urls[w === 400 ? 700 : 400];
      const font = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      writeFileSync(file(w), Buffer.from(await font.arrayBuffer()));
    }
    return { regular: file(400), bold: file(700) };
  } catch (error) {
    console.warn(`Kunde inte hämta ${family} från Google Fonts (${error.message}). Delningsbilden och ikonerna använder ett reservtypsnitt.`);
    console.warn(`Lägg typsnittet som TTF i ${FONT_DIR}/${slugFont(family)}-400.ttf och -700.ttf, och kör npm run ikoner.`);
    return null;
  }
}

export function slugFont(family) {
  return family.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

/**
 * Skriver alla ikoner till public/. brand: { name, light: {primary, primaryForeground, background},
 * dark: {...}, headingFont }. logo: sökväg till en SVG som ersätter bokstaven.
 */
export async function writeIcons(brand, { logo } = {}) {
  mkdirSync("public", { recursive: true });
  const mark = await markFor(brand, logo);
  const L = brand.light;
  const D = brand.dark;

  // icon.svg: rundad ruta i huvudfärgen. I mörkt läge huvudfärgen för mörkt läge.
  const svg = iconSvg({ mark, bg: L.primary, fg: L.primaryForeground, darkBg: D.primary, darkFg: D.primaryForeground, radius: 112, scale: 0.62 });
  writeFileSync("public/icon.svg", svg);

  const sharp = await loadSharp();
  const png = (source, size) => sharp(Buffer.from(source), { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
  const rounded = iconSvg({ mark, bg: L.primary, fg: L.primaryForeground, radius: 112, scale: 0.62 });
  // Hela ytan i färg: iOS rundar hörnen själv och fyller genomskinliga delar med svart.
  const square = iconSvg({ mark, bg: L.primary, fg: L.primaryForeground, radius: 0, scale: 0.56 });
  // Maskable: Android kan klippa till en cirkel, så märket hålls inom mittersta 80 %.
  const maskable = iconSvg({ mark, bg: L.primary, fg: L.primaryForeground, radius: 0, scale: 0.44 });

  writeFileSync("public/apple-icon.png", await sharp(await png(square, 180)).flatten({ background: L.primary }).png().toBuffer());
  writeFileSync("public/icon-192.png", await png(rounded, 192));
  writeFileSync("public/icon-512.png", await png(rounded, 512));
  writeFileSync("public/icon-maskable-512.png", await sharp(await png(maskable, 512)).flatten({ background: L.primary }).png().toBuffer());
  const small = iconSvg({ mark, bg: L.primary, fg: L.primaryForeground, radius: 96, scale: 0.7 });
  writeFileSync("public/favicon.ico", ico([await png(small, 16), await png(small, 32), await png(small, 48)], [16, 32, 48]));
  return ["public/favicon.ico", "public/icon.svg", "public/apple-icon.png", "public/icon-192.png", "public/icon-512.png", "public/icon-maskable-512.png"];
}

async function loadSharp() {
  try {
    return (await import("sharp")).default;
  } catch {
    throw new Error("sharp saknas (följer normalt med Next.js). Kör npm install och försök igen.");
  }
}

/** Märket som SVG-innehåll i en ruta 0..1000: bokstavens kontur, eller kundens logga. */
async function markFor(brand, logo) {
  if (logo) {
    const source = readFileSync(logo, "utf8");
    const viewBox = /viewBox="([^"]+)"/.exec(source)?.[1] ?? "0 0 100 100";
    const inner = source.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
    // Loggan behåller sina egna färger: fg-färgen används inte.
    return { kind: "logo", body: `<svg viewBox="${viewBox}" width="1000" height="1000" preserveAspectRatio="xMidYMid meet">${inner}</svg>` };
  }
  const letter = (brand.name || "P").trim().charAt(0).toLocaleUpperCase("sv") || "P";
  const fontFile = [join(FONT_DIR, `${slugFont(brand.headingFont || brand.font || "")}-700.ttf`)].find((f) => existsSync(f));
  if (fontFile) {
    const opentype = (await import("opentype.js")).default ?? (await import("opentype.js"));
    const font = opentype.parse(readFileSync(fontFile).buffer.slice(0));
    const path = font.getPath(letter, 0, 0, 1000);
    const box = path.getBoundingBox();
    // Centrera bokstavens synliga kontur (inte typsnittets radhöjd) i rutan.
    const w = box.x2 - box.x1;
    const h = box.y2 - box.y1;
    const s = 1000 / Math.max(w, h);
    const dx = (1000 - w * s) / 2 - box.x1 * s;
    const dy = (1000 - h * s) / 2 - box.y1 * s;
    return { kind: "glyph", body: `<path transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)}) scale(${s.toFixed(4)})" d="${path.toPathData(1)}"/>` };
  }
  // Reserv utan typsnittsfil: text med systemets typsnitt.
  return { kind: "glyph", body: `<text x="500" y="500" dominant-baseline="central" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="1250">${escapeXml(letter)}</text>` };
}

function iconSvg({ mark, bg, fg, darkBg, darkFg, radius, scale }) {
  const size = 512 * scale;
  const offset = (512 - size) / 2;
  const style = darkBg
    ? `<style>.bg{fill:${bg}}.fg{fill:${fg}}@media (prefers-color-scheme:dark){.bg{fill:${darkBg}}.fg{fill:${darkFg}}}</style>`
    : `<style>.bg{fill:${bg}}.fg{fill:${fg}}</style>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${style}<rect class="bg" width="512" height="512" rx="${radius}"/><g class="fg" transform="translate(${offset} ${offset}) scale(${(size / 1000).toFixed(4)})">${mark.body}</g></svg>\n`;
}

/** Packar PNG-bilder i en ICO-fil (PNG i ICO fungerar i alla webbläsare sedan Windows Vista). */
function ico(pngs, sizes) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  pngs.forEach((data, i) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(sizes[i] >= 256 ? 0 : sizes[i], 0);
    e.writeUInt8(sizes[i] >= 256 ? 0 : sizes[i], 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  });
  return Buffer.concat([header, ...entries, ...pngs]);
}

/** Läser app/brand.ts (skriven av npm run theme). */
export function readBrand(file = "app/brand.ts") {
  const source = readFileSync(file, "utf8");
  const literal = /export const brand = ([\s\S]*?)(?: as const)?\s*$/.exec(source.replace(/^\s*\/\/.*$/gm, ""))?.[1];
  if (!literal) throw new Error(`Kunde inte läsa ${file}. Kör npm run theme -- --reset för att skriva om den.`);
  return Function(`"use strict"; return (${literal})`)();
}

function escapeXml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
