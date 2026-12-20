#!/usr/bin/env node
// Gör om ikonerna i public/ ur app/brand.ts: favicon.ico, icon.svg, apple-icon.png,
// Android-ikonerna och den maskerbara ikonen. npm run theme gör det här automatiskt.
//
//   npm run ikoner                       namnets första bokstav i kundens färg
//   npm run ikoner -- --logo public/logo.svg   kundens märke i stället för bokstaven

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { downloadFont, readBrand, writeIcons } from "./lib/share-assets.mjs";

const argv = process.argv.slice(2);
const i = argv.indexOf("--logo");
// Loggan som npm run theme -- --logo sparade, om ingen anges nu.
const css = readFileSync("app/globals.css", "utf8");
const saved = /\/\* theme:start (\{.*?\}) \*\//.exec(css);
const logo = i >= 0 ? argv[i + 1] : saved ? JSON.parse(saved[1]).logo : undefined;
if (logo && !existsSync(logo)) {
  console.error(`Hittar inte loggan ${logo}. Ange en SVG-fil, till exempel public/logo.svg.`);
  process.exit(1);
}
// En ny logga sparas i temat, så att nästa npm run theme behåller den i ikonerna.
if (i >= 0 && saved) {
  const settings = { ...JSON.parse(saved[1]), logo };
  const json = JSON.stringify(settings).replace(/\*\//g, "*\\/");
  writeFileSync("app/globals.css", css.replace(saved[0], () => `/* theme:start ${json} */`));
}
const brand = readBrand();
await downloadFont(brand.headingFont || brand.font);
const files = await writeIcons(brand, { logo });
console.log(`Skrev ${files.join(", ")}.`);
