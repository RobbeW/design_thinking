// Checks the persona content: renders every combination and reports rule breaks.
// Usage: node content/check-content.mjs content/persona-content.json [--stil]
// Automatic: every problem tied to the brief's place ({Plek}), leftover tokens, need-wording in frustrations, sentences starting with a pronoun token,
// tokens on draft cards, unknown exclusion ids, hands too small per role, card / sentence / draft-card length,
// movement and sense words outside the kenmerk. Still needs a human read: solution hints, tone, respect.
import fs from "node:fs";

const C = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const CATS = ["rollen", "kenmerken", "functies", "locaties"];
const MAX_SENTENCE = 12, MAX_CARD = 110, MAX_DRAFT = 10;   // written for 12-year-olds; MAX_CARD = card body without the brief line
const TEXT_SKIP = new Set(["id", "titel", "kaarttekst", "uitleg", "bron", "type", "uitsluiten", "docent_behoeften", "leeftijd"]);
const BANNED = /\b(heeft nood aan|nodig|zou helpen|oplossing|moet er(?: een)? .* komen)\b/i;
const MOVE = /\b(staan|staat|sta|lopen|loopt|loop|fietst|fietsen|trap nemen|neemt de trap|ziet|kijkt|hoort|leest)\b/i;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const words = s => s.split(/\s+/).filter(Boolean).length;

function fill(text, ctx){
  return text.replace(/\{(\w+)\}/g, (m, k) => {
    const v = ctx[k.toLowerCase()];
    if (v === undefined) return m;                    // leave unknown tokens visible
    return k[0] === k[0].toUpperCase() ? cap(v) : v;
  });
}

// Same layout as persona/persona.js → cardData()
function card({ rol, kenmerk, functie, locatie, naam, vnw, leeftijd }){
  const p = C.voornaamwoorden[vnw];
  const f = t => fill(t, { naam, leeftijd: String(leeftijd), vnw: p.vnw, bez: p.bez, obj: p.obj, plek: functie.plek });
  return {
    wie: `${naam}, ${leeftijd} jaar — ${rol.titel}`,
    opdracht: `Een ruimte voor ${functie.titel}: ${functie.kaarttekst}`,
    bouwplek: `Bouwplek (voor straks): ${locatie.titel} — ${locatie.kaarttekst}`,
    over: [rol.routine, kenmerk.situatie].map(f).join(" "),
    zegt: f(kenmerk.citaat),
    doet: f(kenmerk.doet),
    denkt: f(rol.denkt),
    voelt: f(kenmerk.voelt),
    misloopt: kenmerk.frustraties.map(f)       // one problem: both lines come from the kenmerk, set in the brief's place
  };
}

const problems = [], warnings = [];
const ids = new Set();
for (const cat of CATS) for (const it of C[cat]) {
  if (ids.has(it.id)) problems.push(`dubbele id: ${it.id}`);
  ids.add(it.id);
  for (const k of ["titel", "kaarttekst"]) if (/\{\w+\}/.test(it[k] || "")) problems.push(`token op kaart (${k}): ${cat}/${it.id}`);
  if (words(it.kaarttekst || "") > MAX_DRAFT) warnings.push(`kaarttekst > ${MAX_DRAFT} woorden: ${cat}/${it.id}`);
  for (const [k, v] of Object.entries(it)) {
    if (TEXT_SKIP.has(k)) continue;
    for (const s of [].concat(v)) {
      if (typeof s !== "string") continue;
      if (/(^|[.!?;]\s+)\{(Vnw|Bez|Obj)\}/.test(s)) problems.push(`zin begint met voornaamwoord: ${cat}/${it.id}.${k}`);
      for (const zin of s.split(/(?<=[.!?])\s+/)) if (words(zin) > MAX_SENTENCE) warnings.push(`zin > ${MAX_SENTENCE} woorden: ${cat}/${it.id}.${k}`);
      if (cat !== "kenmerken" && MOVE.test(s)) warnings.push(`beweging/zintuig buiten kenmerk ("${s.match(MOVE)[0]}"): ${cat}/${it.id}.${k}`);
    }
  }
  if (cat === "kenmerken") {
    for (const r of it.uitsluiten?.rollen || []) if (!C.rollen.some(x => x.id === r)) problems.push(`onbekende rol in uitsluiten: ${it.id} → ${r}`);
    if (it.frustraties.length !== 2) problems.push(`kenmerk ${it.id} heeft geen 2 frustraties`);
    for (const fr of it.frustraties) if (!fr.startsWith("{Plek}")) problems.push(`frustratie niet gekoppeld aan de plek ({Plek} vooraan): ${it.id}`);
  }
  if (cat === "functies" && !it.plek) problems.push(`functie zonder plek: ${it.id}`);
}
for (const rol of C.rollen) {
  const k = C.kenmerken.filter(km => !(km.uitsluiten?.rollen || []).includes(rol.id)).length;
  if (k < 6) warnings.push(`rol ${rol.id} heeft maar ${k} kenmerken (hand van 3 wordt eentonig)`);
}

let n = 0, maxCard = 0, personas = 0;
for (const rol of C.rollen) for (const kenmerk of C.kenmerken) {
  if ((kenmerk.uitsluiten?.rollen || []).includes(rol.id)) continue;
  personas++;
  for (const functie of C.functies) for (const locatie of C.locaties)
  for (const vnw of Object.keys(C.voornaamwoorden)) {
    const c = card({ rol, kenmerk, functie, locatie, naam: "Naam", vnw, leeftijd: rol.leeftijd[0] });
    n++;
    const all = JSON.stringify(c);
    if (/\{\w+\}/.test(all)) problems.push(`token over: ${all.match(/\{\w+\}/)[0]} (${rol.id}/${kenmerk.id})`);
    if (c.misloopt.some(s => BANNED.test(s))) problems.push(`behoefte-taal in frustratie (${kenmerk.id})`);
    maxCard = Math.max(maxCard, words([c.over, c.zegt, c.doet, c.denkt, c.voelt, ...c.misloopt].join(" ")));
  }
}

const P = [...new Set(problems)], W = [...new Set(warnings)];
console.log(`persona's (rol × kenmerk): ${personas}  kaartvarianten: ${n}  langste kaarttekst: ${maxCard} woorden (limiet ${MAX_CARD})  problemen: ${P.length}  waarschuwingen: ${W.length}`);
if (maxCard > MAX_CARD) console.log("  - kaart te lang");
P.forEach(p => console.log("  probleem:", p));
W.forEach(w => console.log("  let op:", w));
if (process.argv.includes("--stil")) process.exit(P.length || maxCard > MAX_CARD ? 1 : 0);

const by = (arr, id) => arr.find(x => x.id === id);
for (const ex of [
  { rol: "leerling-eerste-graad", kenmerk: "ziet-wazig", functie: "steam", locatie: "in-de-lucht", naam: "Noor", vnw: "zij", leeftijd: 13 },
  { rol: "leerkracht-praktijkvak", kenmerk: "gebruikt-rolstoel", functie: "pauze", locatie: "ter-land", naam: "Sam", vnw: "die", leeftijd: 41 }
]) {
  const c = card({ ...ex, rol: by(C.rollen, ex.rol), kenmerk: by(C.kenmerken, ex.kenmerk), functie: by(C.functies, ex.functie), locatie: by(C.locaties, ex.locatie) });
  console.log("\n" + JSON.stringify(c, null, 2));
}
