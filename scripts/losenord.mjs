#!/usr/bin/env node
// Lösenordsskydd för den publicerade prototypen, utan inloggning på Vercel.
//
//   npm run losenord          skapar ett lösenord (fyra ord och ett tal) och sparar det i repot
//   npm run losenord -- --av  tar bort skyddet
//
// Skyddet läggs in av Antrops gemensamma publicering (antrop-ab/.github, gate/) vid nästa
// publicering. Hjälpskriptet finns där, så att det är detsamma för alla repon.
import { spawnSync } from "node:child_process";
import { cleanGhEnv, repoSlug, say } from "./lib/util.mjs";

const slug = repoSlug();
if (!slug) {
  say("Prototypen har inget repo på GitHub än. Kör npm run ship en gång först.");
  process.exit(2);
}
const src = "https://raw.githubusercontent.com/antrop-ab/.github/main/scripts/losenord.mjs";
const res = await fetch(src);
if (!res.ok) {
  say(`Kunde inte hämta ${src} (${res.status}).`);
  process.exit(1);
}
const r = spawnSync("node", ["--input-type=module", "-", slug, ...process.argv.slice(2)], {
  input: await res.text(),
  stdio: ["pipe", "inherit", "inherit"],
  env: cleanGhEnv(),
});
process.exit(r.status ?? 1);
