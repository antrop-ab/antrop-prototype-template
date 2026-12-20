#!/usr/bin/env node
// Kontrollerar det som syns när länken delas, och sparar delningsbilden som den ser ut
// i en förhandsvisning: hel (LinkedIn, Slack, Teams), beskuren till en kvadrat (WhatsApp,
// iMessage) och liten (en rad i Slack eller Teams på telefonen).
//
//   npm run delning                     mot dev-servern
//   npm run delning -- --url <adress>   mot den publicerade länken (localhost i og:image är då ett fel)
//
// Bilderna hamnar i screenshots/delning/. Lägg dem i chatten när du visar resultatet.

import { mkdirSync, writeFileSync } from "node:fs";
import { findOwnDevServer } from "./lib/browser.mjs";
import { checkShare, printShare } from "./lib/share-check.mjs";

const argv = process.argv.slice(2);
const i = argv.indexOf("--url");
const base = (i >= 0 ? argv[i + 1] : findOwnDevServer()).replace(/\/$/, "");
const published = i >= 0 && !/\/\/(localhost|127\.0\.0\.1)/.test(base);

const result = await checkShare(base, { published });
const passed = printShare(result, `Delning på ${base}`);

// Förhandsvisningarna, så att någon kan titta på bilden i de storlekar den visas i.
try {
  const html = await (await fetch(`${base}/`, { headers: { "user-agent": "Slackbot-LinkExpanding 1.0" } })).text();
  const image = /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i.exec(html)?.[1]?.replace(/&amp;/g, "&");
  if (image) {
    const url = published ? image : `${base}${new URL(image).pathname}${new URL(image).search}`;
    const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
    const sharp = (await import("sharp")).default;
    mkdirSync("screenshots/delning", { recursive: true });
    writeFileSync("screenshots/delning/hel.png", bytes);
    const meta = await sharp(bytes).metadata();
    const side = Math.min(meta.width, meta.height);
    await sharp(bytes).extract({ left: Math.round((meta.width - side) / 2), top: Math.round((meta.height - side) / 2), width: side, height: side }).resize(300, 300).toFile("screenshots/delning/kvadrat.png");
    await sharp(bytes).resize(400).toFile("screenshots/delning/liten.png");
    console.log("\nBilder: screenshots/delning/hel.png, kvadrat.png (WhatsApp, iMessage) och liten.png. Titta på dem.");
  }
} catch (error) {
  console.log(`\nKunde inte spara förhandsvisningarna (${error.message}).`);
}
if (published) console.log("Prova också länken i LinkedIn Post Inspector: https://www.linkedin.com/post-inspector/");
process.exit(passed ? 0 : 1);
