// Validates persona/icons/{category}/{id}.svg against design/icons.yaml (style + output sections).
// Usage:
//   node design/check-icons.mjs              all categories; missing files are listed, not failed
//   node design/check-icons.mjs --batch B1   one batch; missing files fail
//   node design/check-icons.mjs --complete   all 33 icons must exist
//   --dir <folder>                           check another icon folder (default persona/icons)
// Exit code 1 when a problem is found. No dependencies (Node 18+).
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const C = JSON.parse(fs.readFileSync(path.join(ROOT, "content/persona-content.json"), "utf8"));
const YAML_TEXT = fs.readFileSync(path.join(ROOT, "design/icons.yaml"), "utf8");

const CATEGORIES = { rol: C.rollen, kenmerk: C.kenmerken, functie: C.functies, locatie: C.locaties };
const BATCHES = { B1: ["functie"], B2: ["locatie", "rol"], B3: ["kenmerk"] };
const ROOT_ATTRS = {
  xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 24 24", width: "24", height: "24", fill: "none",
  stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round"
};
const ALLOWED = new Set(["path", "circle", "ellipse", "rect", "line", "polyline", "polygon"]);
const FORBIDDEN_ATTRS = new Set(["transform", "class", "id", "style", "stroke-width", "opacity", "filter", "mask", "clip-path"]);
const ACCENT = "#A4C6D7";
const MAX_ELEMENTS = 10, MAX_BYTES = 1500;
const LIVE = { min: 2, max: 22 }, TOL = 0.75;          // geometry centreline must stay within 1.25 … 22.75

const args = process.argv.slice(2);
const batch = args.includes("--batch") ? args[args.indexOf("--batch") + 1] : null;
const complete = args.includes("--complete");
const ICON_DIR = args.includes("--dir") ? path.resolve(args[args.indexOf("--dir") + 1]) : path.join(ROOT, "persona/icons");
if (batch && !BATCHES[batch]) { console.error(`Onbekende batch ${batch}. Kies: ${Object.keys(BATCHES).join(", ")}`); process.exit(2); }
const cats = batch ? BATCHES[batch] : Object.keys(CATEGORIES);

// The inventory in icons.yaml must list exactly the ids in the content file.
const yamlIds = new Set([...YAML_TEXT.matchAll(/^\s+- id: ([a-z0-9-]+)\s*$/gm)].map(m => m[1]));
const contentIds = new Set(Object.values(CATEGORIES).flat().map(x => x.id));
const inventoryDrift = [...contentIds].filter(i => !yamlIds.has(i)).map(i => `ontbreekt in icons.yaml: ${i}`)
  .concat([...yamlIds].filter(i => !contentIds.has(i)).map(i => `staat in icons.yaml maar niet in de inhoud: ${i}`));

function attrs(s){ const o = {}; for (const m of s.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) o[m[1]] = m[2]; return o; }

// Approximate bounding box of path data (end and control points; arcs by end points).
function pathPoints(d){
  const pts = []; const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0;
  const num = () => parseFloat(tok[i++]);
  const isNum = () => i < tok.length && !/^[a-zA-Z]$/.test(tok[i]);
  while (i < tok.length) {
    if (/^[a-zA-Z]$/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C_ = cmd.toUpperCase();
    if (C_ === "Z") { x = sx; y = sy; continue; }
    const take = (n) => { const a = []; for (let k = 0; k < n; k++) a.push(num()); return a; };
    if (!isNum()) { if (C_ !== "Z") i++; continue; }
    if (C_ === "M" || C_ === "L" || C_ === "T") { let [a, b] = take(2); if (rel) { a += x; b += y; } x = a; y = b; pts.push([x, y]); if (C_ === "M") { sx = x; sy = y; cmd = rel ? "l" : "L"; } }
    else if (C_ === "H") { let [a] = take(1); x = rel ? x + a : a; pts.push([x, y]); }
    else if (C_ === "V") { let [b] = take(1); y = rel ? y + b : b; pts.push([x, y]); }
    else if (C_ === "C") { const v = take(6); for (let k = 0; k < 6; k += 2) pts.push([rel ? x + v[k] : v[k], rel ? y + v[k + 1] : v[k + 1]]); x = rel ? x + v[4] : v[4]; y = rel ? y + v[5] : v[5]; }
    else if (C_ === "S" || C_ === "Q") { const v = take(4); for (let k = 0; k < 4; k += 2) pts.push([rel ? x + v[k] : v[k], rel ? y + v[k + 1] : v[k + 1]]); x = rel ? x + v[2] : v[2]; y = rel ? y + v[3] : v[3]; }
    else if (C_ === "A") { const v = take(7); x = rel ? x + v[5] : v[5]; y = rel ? y + v[6] : v[6]; pts.push([x, y]); }
    else i++;
  }
  return pts;
}
function elementPoints(tag, a){
  const n = k => parseFloat(a[k] ?? "0");
  if (tag === "circle") return [[n("cx") - n("r"), n("cy") - n("r")], [n("cx") + n("r"), n("cy") + n("r")]];
  if (tag === "ellipse") return [[n("cx") - n("rx"), n("cy") - n("ry")], [n("cx") + n("rx"), n("cy") + n("ry")]];
  if (tag === "rect") return [[n("x"), n("y")], [n("x") + n("width"), n("y") + n("height")]];
  if (tag === "line") return [[n("x1"), n("y1")], [n("x2"), n("y2")]];
  if (tag === "polyline" || tag === "polygon") { const v = (a.points || "").trim().split(/[\s,]+/).map(Number); const p = []; for (let k = 0; k + 1 < v.length; k += 2) p.push([v[k], v[k + 1]]); return p; }
  if (tag === "path") return pathPoints(a.d || "");
  return [];
}

function checkFile(file, id){
  const out = [], warn = [];
  const src = fs.readFileSync(file, "utf8");
  if (Buffer.byteLength(src) > MAX_BYTES) out.push(`groter dan ${MAX_BYTES} bytes`);
  const root = src.match(/<svg\b([^>]*)>/);
  if (!root) return { out: ["geen <svg>-element"], warn };
  const ra = attrs(root[1]);
  for (const [k, v] of Object.entries(ROOT_ATTRS)) if (ra[k] !== v) out.push(`<svg> ${k} moet "${v}" zijn (is ${ra[k] ?? "afwezig"})`);
  for (const k of Object.keys(ra)) if (!(k in ROOT_ATTRS)) out.push(`<svg> heeft een extra attribuut: ${k}`);
  const body = src.slice(root.index + root[0].length, src.lastIndexOf("</svg>")).replace(/<!--[\s\S]*?-->/g, "");
  const tags = [...body.matchAll(/<\s*([a-zA-Z][\w:-]*)\b([^>]*?)\/?>/g)].filter(m => !m[0].startsWith("</"));
  if (!tags.length) out.push("leeg icoon");
  if (tags.length > MAX_ELEMENTS) out.push(`${tags.length} elementen (max ${MAX_ELEMENTS})`);
  let accents = 0, minV = Infinity, maxV = -Infinity;
  for (const [, tag, rest] of tags) {
    if (!ALLOWED.has(tag)) { out.push(`niet toegelaten element <${tag}>`); continue; }
    const a = attrs(rest);
    for (const k of Object.keys(a)) if (FORBIDDEN_ATTRS.has(k)) out.push(`<${tag}> gebruikt verboden attribuut ${k}`);
    for (const k of ["fill", "stroke"]) if (a[k] && !["none", "currentColor", ACCENT].includes(a[k])) out.push(`<${tag}> ${k}="${a[k]}" (alleen none, currentColor of ${ACCENT})`);
    if (a.stroke === ACCENT) out.push(`<${tag}> accentkleur mag alleen als fill, niet als stroke`);
    if (a.fill === ACCENT) { accents++; if (a.stroke !== "none") out.push(`<${tag}> met accentvulling moet stroke="none" hebben`); }
    for (const m of rest.matchAll(/-?\d+\.(\d{2,})/g)) { warn.push(`<${tag}> getal met meer dan 1 decimaal (${m[0]})`); break; }
    for (const [px, py] of elementPoints(tag, a)) { minV = Math.min(minV, px, py); maxV = Math.max(maxV, px, py); }
  }
  if (accents > 1) out.push(`${accents} vormen met accentvulling (max 1)`);
  if (minV < LIVE.min - TOL || maxV > LIVE.max + TOL) out.push(`vorm buiten het werkvlak 2…22 (gemeten ${minV.toFixed(1)} … ${maxV.toFixed(1)})`);
  else if (minV < LIVE.min || maxV > LIVE.max) warn.push(`raakt de rand van het werkvlak (gemeten ${minV.toFixed(1)} … ${maxV.toFixed(1)})`);
  return { out, warn };
}

let problems = 0, missing = [];
console.log(`Iconen controleren: ${batch ? `batch ${batch} (${cats.join(", ")})` : "alle categorieën"}`);
for (const d of inventoryDrift) { console.log(`  PROBLEEM inventaris: ${d}`); problems++; }
for (const cat of cats) {
  for (const item of CATEGORIES[cat]) {
    const file = path.join(ICON_DIR, cat, `${item.id}.svg`);
    const rel = path.relative(ROOT, file);
    if (!fs.existsSync(file)) { missing.push(rel); continue; }
    const { out, warn } = checkFile(file, item.id);
    console.log(`  ${out.length ? "FOUT" : "ok  "} ${rel}`);
    out.forEach(p => console.log(`       - ${p}`));
    warn.forEach(w => console.log(`       ~ ${w}`));
    problems += out.length;
  }
}
const mustExist = batch || complete;
if (missing.length) {
  console.log(`  ${mustExist ? "ONTBREEKT" : "nog niet getekend"} (${missing.length}): ${missing.map(m => path.basename(m, ".svg")).join(", ")}`);
  if (mustExist) problems += missing.length;
}
console.log(problems ? `Resultaat: ${problems} probleem/problemen.` : "Resultaat: alles in orde.");
process.exit(problems ? 1 : 0);
