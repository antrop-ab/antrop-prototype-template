#!/usr/bin/env node
// Kopplar en Neon-databas till prototypen, utan inloggning på Vercel:
// adressen sparas som repots hemlighet ENV_DATABASE_URL (publiceringen gör den till DATABASE_URL
// på Vercel) och som DATABASE_URL i .env.local för npm run dev.
//
//   printf '%s' "postgresql://..." | npm run db:connect              produktion och förhandslänkar
//   printf '%s' "postgresql://..." | npm run db:connect -- --preview  bara förhandslänkar (dev-gren)
//   printf '%s' "postgresql://..." | npm run db:connect -- --lokalt   bara .env.local
//
// Adressen läses från stdin, så att den inte hamnar i kommandoraden, i koden eller i git.
// Använd den poolade adressen (värdnamnet innehåller "-pooler").

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { cleanGhEnv, repoSlug, run, say, step } from "./lib/util.mjs";

const preview = process.argv.includes("--preview");
const localOnly = process.argv.includes("--lokalt");

if (process.stdin.isTTY) {
  say("Skicka databasens adress via stdin:");
  say(`  printf '%s' "postgresql://..." | npm run db:connect`);
  process.exit(2);
}

const url = readFileSync(0, "utf8").trim();
if (!/^postgres(ql)?:\/\/\S+$/.test(url)) {
  say("Det där ser inte ut som en Postgres-adress (postgresql://...). Inget ändrades.");
  process.exit(1);
}
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
if (!host.includes("-pooler")) {
  say("Obs: adressen är inte poolad. På Vercel fungerar den poolade (-pooler i värdnamnet) bäst.");
}

if (!localOnly) {
  const slug = repoSlug();
  if (!slug) {
    say("Prototypen har inget repo på GitHub än. Kör npm run ship en gång (eller lägg till --lokalt).");
    process.exit(2);
  }
  const name = preview ? "PREVIEW_ENV_DATABASE_URL" : "ENV_DATABASE_URL";
  step(`Sparar adressen som hemligheten ${name} i ${slug}`);
  if (run("gh", ["secret", "set", name, "-R", slug], { input: url, env: cleanGhEnv() }) === null) {
    say("Kunde inte spara hemligheten. Kör gh auth status och kolla att du får skriva i repot.");
    process.exit(1);
  }
  say(preview ? "  Förhandslänkar använder den från nästa publicering." : "  Publicerade versioner använder den från nästa publicering.");
}

// Lokalt: den som kopplas för förhandslänkar (dev) är den som passar npm run dev bäst.
if (preview || localOnly || !existsSync(".env.local") || !/^DATABASE_URL=/m.test(readFileSync(".env.local", "utf8"))) {
  step("Lägger DATABASE_URL i .env.local");
  const file = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
  const line = `DATABASE_URL=${JSON.stringify(url)}`;
  const next = /^DATABASE_URL=.*$/m.test(file) ? file.replace(/^DATABASE_URL=.*$/m, line) : `${file}${file && !file.endsWith("\n") ? "\n" : ""}${line}\n`;
  writeFileSync(".env.local", next, { mode: 0o600 });
}
say("\nKlart.");
