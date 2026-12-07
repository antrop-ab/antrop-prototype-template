#!/usr/bin/env node
// Publicerar prototypen: kontrollerar koden, sparar (commit), laddar upp till
// GitHub (push) och väntar in Vercel. Skriver ut länken att dela.
//
//   npm run ship
//   npm run ship -- "Lägg till betalsidan"      eget meddelande för sparpunkten
//   npm run ship -- --no-check                  hoppa över typkontrollen och flödena
//   npm run ship -- --template                  bara för mallens förvaltare: publicera mallen själv
//
// Första gången skapas ett privat repo på GitHub (i organisationen i
// mall.config.json om du är medlem). GitHub Actions (.github/workflows/publicera.yml)
// publicerar sedan till Antrops gemensamma Vercel, utan inloggning på Vercel.
// Står du på en branch som börjar med variant- eller preview- blir det en
// förhandsvisning med egen länk. Andra grenar byggs inte (grenlistan i .github/workflows/publicera.yml).

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { cleanGhEnv, config, exec, linkedProject, repoSlug, run, say, step, vercel } from "./lib/util.mjs";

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
step("Publicerar på Vercel");
// Med .github/workflows/publicera.yml publicerar GitHub Actions till Antrops gemensamma Vercel.
// Då behövs ingen inloggning på Vercel: vänta in länken från commit-statusen "Vercel".
let url = existsSync(".github/workflows/publicera.yml") ? await waitForActions() : null;
if (!url) {
  if (!linkedProject()) {
    if (!exec("node", ["scripts/vercel-link.mjs"])) process.exit(2);
  }
  // Med publicera.yml är Vercels egen Git-koppling avstängd: publicera direkt.
  url = (existsSync(".github/workflows/publicera.yml") ? null : await waitForGitDeployment()) ?? deployDirectly();
}
if (!url) {
  say("Publiceringen misslyckades. Be Claude titta på loggen: npx vercel logs eller vercel.com.");
  process.exit(1);
}
// Länken från Actions är redan den fasta adressen.
const alias = branch === "main" && /vercel\.app/.test(url) && linkedProject() ? productionAlias(url) : null;
say(`\nKlart! ${branch === "main" ? "Länken att dela" : "Förhandsvisning av branchen"}:\n  ${alias ?? url}`);
if (alias) say(`(Den här versionen: ${url})`);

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
      say("GitHub Actions startade ingen publicering. Provar direkt från datorn.");
      return null;
    }
    if (r?.status === "completed") {
      // Körningen är klar utan status: VERCEL_TOKEN saknas (då postar workflowet ingen status).
      say(`GitHub Actions kunde inte publicera (saknas VERCEL_TOKEN?): ${r.html_url ?? ""}. Provar direkt från datorn.`);
      return null;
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

/** Vercel bygger själv vid push om GitHub-kopplingen finns. Vänta in resultatet. */
async function waitForGitDeployment() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let deployment = null;
  for (let i = 0; i < 8 && !deployment; i++) {
    await sleep(3000);
    const list = gh(["api", `repos/${slug}/deployments?sha=${sha}`, "--jq", "[.[] | {id, creator: .creator.login}]"]);
    deployment = JSON.parse(list || "[]").find((d) => /vercel/i.test(d.creator ?? ""));
  }
  if (!deployment) return null;
  say("Vercel bygger prototypen. Det tar ungefär en minut.");
  for (let i = 0; i < 120; i++) {
    const status = gh(["api", `repos/${slug}/deployments/${deployment.id}/statuses`, "--jq", ".[0] | {state, environment_url, target_url}"]);
    const s = JSON.parse(status || "{}");
    if (s.state === "success") return s.environment_url || s.target_url;
    if (s.state === "failure" || s.state === "error") {
      say(`Bygget misslyckades: ${s.target_url ?? ""}`);
      return null;
    }
    await sleep(5000);
  }
  say("Bygget tar ovanligt lång tid. Kolla vercel.com.");
  return null;
}

/** Utan GitHub-koppling: bygg och publicera direkt från datorn. */
function deployDirectly() {
  say("Publicerar direkt från datorn (ingen GitHub-koppling hos Vercel).");
  const out = vercel(["deploy", "--yes", ...(branch === "main" ? ["--prod"] : [])], { timeout: 600_000 });
  // Nyare Vercel CLI svarar med JSON när den inte körs i en terminal.
  const json = out?.match(/\{[\s\S]*\}/)?.[0];
  if (json) {
    try {
      const data = JSON.parse(json);
      const found = (branch === "main" && data.productionUrl) || data.deployment?.url || data.url || data.productionUrl;
      if (found) return found.startsWith("http") ? found : `https://${found}`;
    } catch {
      // Inte JSON: leta efter adressen i texten nedan.
    }
  }
  return out?.match(/https:\/\/[^\s"]+\.vercel\.app/g)?.pop() ?? null;
}

function productionAlias(deploymentUrl) {
  const out = vercel(["inspect", deploymentUrl]);
  const aliases = out?.match(/https:\/\/[^\s]+\.vercel\.app/g) ?? [];
  return aliases.filter((a) => a !== deploymentUrl).sort((a, b) => a.length - b.length)[0] ?? null;
}
