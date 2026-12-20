// Kontrollerar det som syns när prototypens länk delas: titel, beskrivning, delningsbild,
// ikoner och manifest. Används av npm run verify, npm run ship och npm run delning.
//
// Sidan läses som Slack läser den (Slackbot), så att en lösenordsskyddad prototyp visar
// det som delningsrobotarna får se. published: true betyder att adressen är den publicerade,
// och då är localhost i og:image ett fel (ingen annan når den).

const BOT = "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)";
const MAX_SHARE_BYTES = 300 * 1024; // WhatsApp visar ofta ingen bild över 300 kB.

export async function checkShare(base, { published = false, timeout = 60_000 } = {}) {
  const errors = [];
  const warnings = [];
  const ok = [];
  const root = base.replace(/\/$/, "");
  const get = (url, accept) =>
    fetch(url, { headers: { "user-agent": BOT, ...(accept && { accept }) }, redirect: "follow", signal: AbortSignal.timeout(timeout) });

  let html = "";
  try {
    const res = await get(`${root}/`, "text/html");
    html = await res.text();
  } catch (error) {
    errors.push(`Startsidan svarar inte (${error.message}).`);
    return { errors, warnings, ok };
  }
  const tags = parseHead(html);
  const meta = (key) => tags.meta[key];
  const local = (u) => /\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/.test(u);

  for (const key of ["og:title", "og:description"]) if (!meta(key)) errors.push(`${key} saknas: länken får ingen ${key === "og:title" ? "titel" : "beskrivning"} när den delas.`);
  if (meta("twitter:card") !== "summary_large_image") warnings.push("twitter:card är inte summary_large_image: X visar en liten bild i stället för en stor.");
  if (!meta("og:image:alt")) warnings.push("og:image:alt saknas: skärmläsare får ingen beskrivning av delningsbilden.");

  const image = meta("og:image");
  if (!image) {
    errors.push("Delningsbild saknas (og:image). Länken blir en grå ruta i LinkedIn, Slack och WhatsApp. Se app/opengraph-image.tsx.");
  } else if (!/^https?:\/\//.test(image)) {
    errors.push(`og:image är inte en hel adress (${image}). Sätt metadataBase i app/layout.tsx (lib/site.ts).`);
  } else if (published && local(image)) {
    errors.push(`Delningsbilden pekar på ${image}, som bara finns på din dator. SITE_URL saknades i bygget (lib/site.ts).`);
  } else if (published && new URL(image).host !== new URL(root).host) {
    warnings.push(`Delningsbilden ligger på ${new URL(image).host}, inte på ${new URL(root).host}. Stämmer SITE_URL?`);
  } else {
    // Bilden hämtas från samma server som sidan, så att den går att kontrollera lokalt också.
    const url = published ? image : `${root}${new URL(image).pathname}${new URL(image).search}`;
    try {
      const res = await get(url);
      const type = res.headers.get("content-type") || "";
      const bytes = Buffer.from(await res.arrayBuffer());
      if (res.status !== 200) errors.push(`Delningsbilden svarar ${res.status}${res.status === 401 ? " (ligger den bakom lösenordet?)" : ""}: ${url}`);
      else if (!/^image\/(png|jpe?g|gif|webp)/.test(type)) errors.push(`Delningsbilden har fel innehållstyp (${type}): ${url}`);
      else {
        const size = imageSize(bytes);
        if (bytes.length > MAX_SHARE_BYTES) warnings.push(`Delningsbilden är ${Math.round(bytes.length / 1024)} kB. WhatsApp visar ofta ingen bild över 300 kB.`);
        if (!size) warnings.push("Kunde inte läsa delningsbildens storlek.");
        else if (size.width < 1200 || size.height < 627 || Math.abs(size.width / size.height - 1.905) > 0.05)
          warnings.push(`Delningsbilden är ${size.width}×${size.height}. LinkedIn och Facebook vill ha 1200×630.`);
        if (size) ok.push(`delningsbild ${size.width}×${size.height}, ${type}, ${Math.round(bytes.length / 1024)} kB`);
      }
    } catch (error) {
      errors.push(`Delningsbilden gick inte att hämta (${error.message}): ${url}`);
    }
  }

  const canonical = tags.link.canonical?.[0];
  if (published && canonical && local(canonical)) errors.push(`canonical pekar på ${canonical}. SITE_URL saknades i bygget.`);

  // Ikonerna: fliken, iPhone-hemskärmen och Android.
  const icons = tags.link.icon ?? [];
  if (!icons.length) errors.push("Ingen ikon (<link rel=\"icon\">). Kör npm run ikoner.");
  const fetchOk = async (path, check) => {
    try {
      const res = await get(new URL(path, `${root}/`).href);
      if (res.status !== 200) return `${path} svarar ${res.status}`;
      return check ? check(Buffer.from(await res.arrayBuffer()), res.headers.get("content-type") || "") : null;
    } catch (error) {
      return `${path} gick inte att hämta (${error.message})`;
    }
  };
  for (const href of icons) {
    const problem = await fetchOk(href);
    if (problem) errors.push(`Ikonen ${problem}.`);
  }
  const ico = await fetchOk("/favicon.ico");
  if (ico) warnings.push(`favicon.ico: ${ico}. Äldre webbläsare och Google Sök letar efter den.`);
  const apple = tags.link["apple-touch-icon"]?.[0];
  if (!apple) errors.push("apple-touch-icon saknas: iPhone gör en skärmdump av sidan i stället för en ikon på hemskärmen.");
  else {
    const problem = await fetchOk(apple, (b) => {
      const s = imageSize(b);
      if (!s) return `${apple} är ingen PNG`;
      if (s.width !== 180 || s.height !== 180) return `${apple} är ${s.width}×${s.height}, ska vara 180×180`;
      if (s.alpha) return `${apple} är genomskinlig: iOS fyller genomskinligt med svart`;
      return null;
    });
    if (problem) errors.push(`Hemskärmsikonen: ${problem}.`);
  }
  const manifest = tags.link.manifest?.[0];
  if (!manifest) errors.push("Manifest saknas: prototypen kan inte läggas på hemskärmen som en app på Android.");
  else {
    try {
      const res = await get(new URL(manifest, `${root}/`).href);
      const m = await res.json();
      const list = m.icons ?? [];
      if (!list.some((i) => i.sizes === "192x192")) errors.push("Manifestet saknar en ikon på 192×192.");
      if (!list.some((i) => i.sizes === "512x512")) errors.push("Manifestet saknar en ikon på 512×512.");
      if (!list.some((i) => /maskable/.test(i.purpose ?? ""))) warnings.push("Manifestet saknar en maskable-ikon: Android kan klippa ikonen.");
      for (const i of list) {
        const problem = await fetchOk(i.src);
        if (problem) errors.push(`Manifestets ikon ${problem}.`);
      }
      if (!m.name) errors.push("Manifestet saknar name.");
    } catch (error) {
      errors.push(`Manifestet gick inte att läsa (${error.message}).`);
    }
  }

  // robots.txt får inte stoppa delningsrobotarna (LinkedIn följer den).
  try {
    const res = await get(`${root}/robots.txt`);
    if (res.status === 200 && blocksEveryone(await res.text()))
      errors.push("robots.txt stoppar alla robotar: LinkedIn och flera andra visar då ingen förhandsvisning. Använd noindex i stället (app/robots.ts).");
  } catch {}

  if (!errors.length) ok.unshift(`titel "${meta("og:title")}"`);
  return { errors, warnings, ok };
}

/** Skriver ut resultatet. Returnerar true om inget fel hittades. */
export function printShare({ errors, warnings, ok }, label = "Delning") {
  console.log(`\n${label}`);
  for (const e of errors) console.log(`  ✗ ${e}`);
  for (const w of warnings) console.log(`  ! ${w}`);
  if (!errors.length) console.log(`  ✓ ${ok.join(", ")}, ikoner och manifest`);
  return errors.length === 0;
}

/** Om gruppen för `User-agent: *` i robots.txt har `Disallow: /`. Andra robotars grupper räknas inte. */
function blocksEveryone(text) {
  let agents = [];
  let inRules = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (inRules) agents = [];
      inRules = false;
      agents.push(value);
    } else {
      inRules = true;
      if (key === "disallow" && value === "/" && agents.includes("*")) return true;
    }
  }
  return false;
}

function parseHead(html) {
  const head = html.split(/<\/head>/i)[0];
  const meta = {};
  const link = {};
  const attr = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag)?.slice(2).find((v) => v !== undefined);
  const decode = (s) => s?.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
    const key = attr(tag, "property") ?? attr(tag, "name");
    if (key && !(key in meta)) meta[key] = decode(attr(tag, "content"));
  }
  for (const [tag] of head.matchAll(/<link\b[^>]*>/gi)) {
    for (const rel of (attr(tag, "rel") ?? "").toLowerCase().split(/\s+/)) {
      if (!rel) continue;
      (link[rel] ??= []).push(decode(attr(tag, "href")));
    }
  }
  return { meta, link };
}

/** Bredd och höjd ur en PNG eller JPEG, och om PNG:n har genomskinlighet. */
export function imageSize(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) {
    const colorType = b[25];
    // Färgtyp 4 och 6 har alfakanal. En tRNS-del gör också bilden genomskinlig.
    let alpha = colorType === 4 || colorType === 6;
    for (let i = 8; i + 8 < b.length; ) {
      const len = b.readUInt32BE(i);
      const type = b.toString("latin1", i + 4, i + 8);
      if (type === "tRNS") alpha = true;
      if (type === "IDAT" || type === "IEND") break;
      i += 12 + len;
    }
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), alpha };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5), alpha: false };
      i += 2 + len;
    }
  }
  return null;
}
