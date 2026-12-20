#!/usr/bin/env node
// Publicerar prototypen: kontrollerar koden, sparar (commit), laddar upp till
// GitHub (push) och väntar in Vercel. Skriver ut länken att dela.
//
//   npm run ship
//   npm run ship -- "Lägg till betalsidan"      eget meddelande för sparpunkten
//   npm run ship -- --no-check                  hoppa över typkontrollen och flödena
//   npm run ship -- --template                  bara för mallens förvaltare: ladda upp mallen själv (publiceras inte)
//
// Första gången skapas ett privat repo på GitHub (i organisationen i
// mall.config.json om du är medlem). GitHub Actions (.github/workflows/publicera.yml)
// publicerar sedan till Antrops gemensamma Vercel, utan inloggning på Vercel.
// Står du på en branch som börjar med variant- eller preview- blir det en
// förhandsvisning med egen länk. Andra grenar byggs inte (grenlistan i .github/workflows/publicera.yml).

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { cleanGhEnv, config, exec, repoSlug, run, say, step } from "./lib/util.mjs";
import { checkShare, printShare } from "./lib/share-check.mjs";
import { readBrand } from "./lib/share-assets.mjs";

const argv = process.argv.slice(2);
const message = argv.find((a) => !a.startsWith("--")) ?? "Uppdatera prototypen";
const env = cleanGhEnv();
const gh = (args, opts) => run("gh", args, { env, ...opts });

// 1. Kontroll ------------------------------------------------------------------
if (!argv.includes("--no-check")) {
  step("Kontrollerar koden");
  if (!exec("npx", ["tsc", "--noEmit"])) {
    say("\nKoden har fel (se ovan). Rätta dem först, annars misslyckas bygget på Vercel.");
    process.exit(1);
  }
  say("Inga fel.");
  // Flödena i flows.json, om dev-servern är igång (npm run verify).
  if (existsSync("flows.json")) {
    step("Kontrollerar flödena");
    const result = spawnSync(process.execPath, ["scripts/verify.mjs"], { stdio: "inherit" });
    if (result.status === 1) {
      say("\nEtt flöde fungerar inte (se ovan). Rätta det först, eller publicera ändå med --no-check.");
      process.exit(1);
    }
    if (result.status !== 0) say("Flödena är INTE kontrollerade. Säg det när du delar länken.");
  }
}

// Delningen: det som syns när länken delas. Filerna ska finnas innan något laddas upp.
if (!argv.includes("--no-check")) {
  step("Kontrollerar delningen");
  const missing = [
    ["app/opengraph-image.tsx", "delningsbilden"],
    ["public/favicon.ico", "favicon.ico"],
    ["public/icon.svg", "ikonen i fliken"],
    ["public/apple-icon.png", "hemskärmsikonen för iPhone"],
    ["public/icon-192.png", "Android-ikonen 192"],
    ["public/icon-512.png", "Android-ikonen 512"],
    ["public/icon-maskable-512.png", "Android-ikonen maskable"],
    ["app/manifest.ts", "manifestet"],
  ].filter(([file]) => !existsSync(file) && !(file === "app/opengraph-image.tsx" && ["png", "jpg"].some((e) => existsSync(`app/opengraph-image.${e}`))));
  if (missing.length) {
    say(`Saknas: ${missing.map(([f, what]) => `${what} (${f})`).join(", ")}. Kör npm run theme (eller npm run ikoner) och försök igen.`);
    process.exit(1);
  }
  if (!/metadataBase|delningBas/.test(readFileSync("app/layout.tsx", "utf8"))) {
    say("app/layout.tsx sätter inte metadataBase. Då pekar delningsbilden på localhost. Använd delningBas från lib/delning.tsx.");
    process.exit(1);
  }
  try {
    const brand = readBrand();
    if (brand.name === "Prototyp" || /Antrops prototypmall/.test(brand.description)) {
      say('Varning: prototypen heter fortfarande "Prototyp" eller har mallens beskrivning. Det är det som syns när länken delas.');
      say('Sätt dem: npm run theme -- --name "Tjänstens namn" --description "En mening om vad den gör".');
    }
  } catch {}
  say("Delningsbild, ikoner och manifest finns.");
}

// 2. Spara ---------------------------------------------------------------------
step("Sparar");
if (!run("git", ["rev-parse", "--is-inside-work-tree"])) exec("git", ["init", "-q", "-b", "main"]);
exec("git", ["add", "-A"]);
const staged = run("git", ["diff", "--cached", "--name-only"]);
if (staged) {
  exec("git", ["commit", "-q", "-m", message]);
  say(`Sparpunkt: ${message}`);
} else {
  say("Inga nya ändringar att spara.");
}
const branch = run("git", ["branch", "--show-current"]) || "main";
const sha = run("git", ["rev-parse", "HEAD"]);
// Statusar äldre än den här körningen hör till en tidigare push (samma commit på en annan gren).
const startedAt = new Date(Date.now() - 5000).toISOString().replace(/\.\d+Z$/, "Z");

// 3. GitHub --------------------------------------------------------------------
step("Laddar upp till GitHub");
let slug = repoSlug();
// En prototyp som klonats direkt från mallen pekar på mallens repo. Publicera aldrig dit.
if (slug === config.templateRepo && !argv.includes("--template")) {
  say(`Prototypen pekar på mallens repo (${slug}). Skapar ett eget repo i stället.`);
  exec("git", ["remote", "remove", "origin"]);
  slug = null;
}
if (!gh(["auth", "status", "--hostname", "github.com"])) {
  say("Du är inte inloggad på GitHub. Kör: gh auth login --hostname github.com --git-protocol https --web");
  process.exit(2);
}
if (!slug) {
  const login = gh(["api", "user", "--jq", ".login"]);
  const member = gh(["api", `user/memberships/orgs/${config.githubOwner}`, "--jq", ".state"]) === "active";
  const owner = member ? config.githubOwner : login;
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const name = (pkg.name && pkg.name !== "antrop-prototype-template" ? pkg.name : basename(process.cwd())).toLowerCase();
  say(`Skapar det privata repot ${owner}/${name}`);
  if (!exec("gh", ["repo", "create", `${owner}/${name}`, "--private", "--source", ".", "--remote", "origin", "--push"], { env })) {
    say("Kunde inte skapa repot. Finns det redan ett med samma namn? Byt namn i package.json och försök igen.");
    process.exit(1);
  }
  slug = `${owner}/${name}`;
  // Grenar tas bort automatiskt när en pull request mergas.
  gh(["api", "-X", "PATCH", `repos/${slug}`, "-F", "delete_branch_on_merge=true", "--silent"]);
} else if (!exec("git", ["push", "-u", "origin", branch])) {
  say("Uppladdningen misslyckades. Har någon annan pushat? Kör git pull och försök igen.");
  process.exit(1);
}
say(`https://github.com/${slug}`);

// 4. Vercel --------------------------------------------------------------------
// Samma regel som grenlistan i publicera.yml: bara main, variant-* och preview-* byggs.
if (!/^(main$|variant-|preview-)/.test(branch)) {
  say(`\nGrenen ${branch} byggs inte på Vercel (det sparar byggkostnad).`);
  say("Testa lokalt, och merga till main när det är klart. Behövs en egen länk: döp grenen till variant-… eller preview-….");
  process.exit(0);
}
if (slug === config.templateRepo) {
  say("\nMallen är uppladdad. Mallen själv publiceras inte, bara prototyper som skapats från den.");
  process.exit(0);
}
step("Publicerar på Vercel");
// GitHub Actions (.github/workflows/publicera.yml) publicerar till Antrops gemensamma Vercel.
// Ingen inloggning på Vercel behövs: länken kommer som commit-statusen "Vercel".
if (!existsSync(".github/workflows/publicera.yml")) {
  say("Prototypen saknar .github/workflows/publicera.yml, som publicerar den.");
  say("Be Claude lägga in den (skillen antrop-publicera i antrop-toolbox), och kör sedan npm run ship igen.");
  process.exit(2);
}
const url = await waitForActions();
// Som en delningsrobot ser länken: localhost i og:image är här ett fel.
const share = await checkShare(url, { published: true }).catch((error) => ({ errors: [error.message], warnings: [], ok: [] }));
if (!printShare(share, "Så ser länken ut när den delas")) {
  say("Länken fungerar, men förhandsvisningen när den delas är trasig (se ovan). Rätta det och publicera igen.");
}
say(`\nKlart! ${branch === "main" ? "Länken att dela" : "Förhandslänk för grenen"}:\n  ${url}`);

// ---------------------------------------------------------------------------

/** GitHub Actions (publicera.yml) bygger vid push. Vänta in statusen "Vercel" på commiten. */
async function waitForActions() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const json = (out) => {
    try {
      return JSON.parse(out || "null");
    } catch {
      return null;
    }
  };
  // Bara statusar från den här körningen räknas: samma commit kan redan ha en från en annan gren.
  const read = () =>
    json(gh(["api", `repos/${slug}/commits/${sha}/statuses`, "--jq", `[.[] | select(.context == "Vercel" and .created_at >= "${startedAt}")][0] // empty | {state, target_url}`]));
  const runFor = () =>
    json(gh(["api", `repos/${slug}/actions/runs?head_sha=${sha}&event=push`, "--jq", `[.workflow_runs[] | select(.name == "publicera" and .created_at >= "${startedAt}")][0] // empty | {status, conclusion, html_url}`]));
  let s = null;
  // Workflowet postar en status inom någon minut. Kommer ingen: finns det alls en körning?
  for (let i = 0; i < 120 && !s; i++) {
    await sleep(5000);
    s = read();
    if (s) break;
    const r = runFor();
    if (i >= 12 && !r) {
      say("GitHub Actions startade ingen publicering. Är Actions avstängt i repot? Kolla fliken Actions på GitHub.");
      process.exit(1);
    }
    if (r?.status === "completed") {
      say(`GitHub Actions kunde inte publicera: ${r.html_url ?? ""}`);
      say("Öppna länken och läs felet. Saknas VERCEL_TOKEN behöver en ägare av antrop-ab lägga in den (README i antrop-ab/.github).");
      process.exit(1);
    }
  }
  if (!s) {
    say("Publiceringen tar ovanligt lång tid. Kolla Actions på GitHub.");
    process.exit(1);
  }
  say("GitHub Actions publicerar prototypen. Det tar ungefär en minut.");
  for (let i = 0; i < 180; i++) {
    if (s?.state === "success") return s.target_url;
    if (s?.state === "failure" || s?.state === "error") {
      say(`Publiceringen misslyckades. Loggen: ${s.target_url ?? ""}`);
      process.exit(1);
    }
    await sleep(5000);
    s = read() ?? s;
  }
  say("Publiceringen tar ovanligt lång tid. Kolla Actions på GitHub.");
  process.exit(1);
}
