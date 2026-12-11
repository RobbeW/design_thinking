/* Persona-bouwer
   Flow: start → bouwen (4 kaarten + naam = 5 stappen) → genereren → personakaart + werkblad.
   Content model: ../content/persona-model.md · data: ../content/persona-content.json */
"use strict";

const ASSET_VERSION = "2026-12-11b";   // keep equal to the ?v= in index.html (cache busting)

const CFG = {
  contentUrl: "../content/persona-content.json",
  storageKey: "dt_persona_v1",
  settingsKey: "dt_persona_settings_v1",
  password: "Accenture",          // same teacher password as the card tool (client-side: a deterrent, not security)
  minutesDefault: 5,
  minutesOptions: [3, 4, 5, 6, 7, 8, 10, 12, 15],
  dealMs: 450,                    // brand loading pattern
  names: ["Noor", "Sam", "Robin", "Lou", "Jules", "Mila", "Amir", "Lina", "Finn", "Nina", "Elias", "Sara", "Ruben", "Yasmine", "Kobe", "Ella", "Bas", "Ines", "Wout", "Zoë"]
};

const SLOTS = [
  { key: "rol",       cat: "rollen",     label: "Rol",       part: "Persona",  vraag: "Wie is je persona?" },
  { key: "kenmerk",   cat: "kenmerken",  label: "Kenmerk",   part: "Persona",  vraag: "Wat is er anders?" },
  { key: "functie",   cat: "functies",   label: "Functie",   part: "Opdracht", vraag: "Wat doe je in de nieuwe ruimte?" },
  { key: "locatie",   cat: "locaties",   label: "Locatie",   part: "Opdracht", vraag: "Waar bouw je straks?" }
];
const IDENT = SLOTS.length;        // step index of the name/pronoun/age step
const STEP_LABELS = [...SLOTS.map(s => s.label), "Naam"];

const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let C = null;                       // content
let mode = "real";                  // "real" | "demo"
let real = null, demo = null;       // state objects
let teacherUnlocked = false;
let showKey = false;
let timerHandle = null;
let transitionId = 0;
let announcedMinute = false;

/* ---------- utilities ---------- */
function rnd(n){ const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % n; }
function shuffle(a){ const x = [...a]; for(let i = x.length - 1; i > 0; i--){ const j = rnd(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; }
function esc(s){ return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function cap(s){ return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function item(cat, id){ return C[cat].find(x => x.id === id) || null; }
function slotItem(st, key){ const s = SLOTS.find(x => x.key === key); return st.picks[key] ? item(s.cat, st.picks[key]) : null; }
function announce(text){ const el = $("announce"); el.textContent = ""; setTimeout(() => { el.textContent = text; }, 30); }
function initials(name){ return name.trim().split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase() || "?"; }

function fresh(){
  return { v: 1, phase: "start", step: 0, hands: {}, picks: {}, joker: false, endsAt: null, totalMs: null,
           timedOut: false, naam: "", vnw: "", leeftijd: null, generatedAt: null,
           werk: { probleem: null, behoeften: [{ nood: "", omdat: "" }, { nood: "", omdat: "" }], hmw: "" } };
}
function S(){ return mode === "demo" ? demo : real; }
function save(){
  if(mode !== "real") return;      // the demo is never stored
  try { localStorage.setItem(CFG.storageKey, JSON.stringify(real)); } catch(e) {}
}
function load(){
  try { const r = JSON.parse(localStorage.getItem(CFG.storageKey) || "null"); if(r && r.v === 1) return { ...fresh(), ...r }; } catch(e) {}
  return fresh();
}
function settings(){
  try { return { minutes: CFG.minutesDefault, ...JSON.parse(localStorage.getItem(CFG.settingsKey) || "{}") }; } catch(e) { return { minutes: CFG.minutesDefault }; }
}
function saveSettings(s){ try { localStorage.setItem(CFG.settingsKey, JSON.stringify(s)); } catch(e) {} }

/* ---------- token filling (same rules as content/check-content.mjs) ---------- */
function filler(st){
  const p = C.voornaamwoorden[st.vnw] || C.voornaamwoorden.die;
  const f = slotItem(st, "functie");
  const ctx = { naam: st.naam, leeftijd: String(st.leeftijd), vnw: p.vnw, bez: p.bez, obj: p.obj, plek: f ? f.plek : "" };
  return (t) => t.replace(/\{(\w+)\}/g, (m, k) => {
    const v = ctx[k.toLowerCase()];
    if(v === undefined) return m;
    return k[0] === k[0].toUpperCase() ? cap(v) : v;
  });
}

/* ---------- dealing ---------- */
function compatible(st, slotKey, it){
  if(slotKey === "kenmerk" && st.picks.rol) return !(it.uitsluiten?.rollen || []).includes(st.picks.rol);
  return true;
}
function deal(st, slotKey, avoid = []){
  const s = SLOTS.find(x => x.key === slotKey);
  const pool = C[s.cat].filter(it => compatible(st, slotKey, it));
  const unseen = pool.filter(it => !avoid.includes(it.id));
  const source = unseen.length >= 3 ? unseen : pool;
  return shuffle(source).slice(0, 3).map(it => it.id);
}
function handIsValid(st, slotKey){
  const s = SLOTS.find(x => x.key === slotKey);
  const h = st.hands[slotKey];
  return Array.isArray(h) && h.length > 0 && h.every(id => { const it = item(s.cat, id); return it && compatible(st, slotKey, it); });
}

/* ---------- timer ---------- */
function minutesForStart(){ return settings().minutes; }
function startTimer(){
  stopTimer();
  if(mode !== "real" || S().phase !== "build" || S().timedOut) { renderTimer(); return; }
  timerHandle = setInterval(tick, 250);
  tick();
}
function stopTimer(){ if(timerHandle){ clearInterval(timerHandle); timerHandle = null; } }
function remainingMs(){ const st = S(); return st.endsAt ? Math.max(0, st.endsAt - Date.now()) : (st.totalMs || minutesForStart() * 60000); }
function tick(){
  const st = S();
  const left = remainingMs();
  renderTimer();
  if(!announcedMinute && left <= 60000 && left > 55000){ announcedMinute = true; announce("Nog één minuut."); }
  if(left <= 0 && st.phase === "build" && !st.timedOut){ timeUp(); }
}
function renderTimer(){
  const st = S(), box = $("timerBox");
  const show = st.phase === "build";
  box.hidden = !show;
  if(!show) return;
  const total = st.totalMs || minutesForStart() * 60000;
  const left = mode === "demo" ? total : remainingMs();
  const sec = Math.ceil(left / 1000);
  $("timerText").textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  $("timerFill").style.transform = `scaleX(${total ? left / total : 0})`;
  box.classList.toggle("is-paused", mode === "demo" || st.timedOut);
}
function timeUp(){
  const st = S();
  stopTimer();
  for(const s of SLOTS){
    if(!st.picks[s.key]){
      if(!handIsValid(st, s.key)) st.hands[s.key] = deal(st, s.key);
      st.picks[s.key] = st.hands[s.key][rnd(st.hands[s.key].length)];
    }
  }
  const rol = slotItem(st, "rol");
  if(!st.naam.trim()) st.naam = CFG.names[rnd(CFG.names.length)];
  if(!st.vnw) st.vnw = ["zij", "hij", "die"][rnd(3)];
  if(st.leeftijd == null || st.leeftijd < rol.leeftijd[0] || st.leeftijd > rol.leeftijd[1]) st.leeftijd = rol.leeftijd[0] + rnd(rol.leeftijd[1] - rol.leeftijd[0] + 1);
  st.timedOut = true;
  st.step = IDENT;
  save();
  announce("De tijd is om. De app koos voor jou.");
  render({ focus: true });
}

/* ---------- navigation ---------- */
function firstMissing(st){ return SLOTS.findIndex(s => !st.picks[s.key]); }
let pendingNotice = "";
function go(step){
  const st = S();
  if(step < 0 || step > IDENT) return;
  if(st.timedOut && step !== IDENT) return;
  const miss = firstMissing(st);
  if(step === IDENT && miss !== -1){
    step = miss;
    pendingNotice = `Kies eerst een kaart: ${SLOTS[miss].label}.`;
  }
  const id = ++transitionId;                  // latest wins
  st.step = step;
  const slot = SLOTS[step];
  const needsDeal = slot && !handIsValid(st, slot.key);
  if(needsDeal){
    st.hands[slot.key] = deal(st, slot.key);
    save();
    renderBuild({ loading: true });
    setTimeout(() => { if(id === transitionId){ renderBuild({ reveal: true, focus: true }); } }, CFG.dealMs);
  } else {
    save();
    renderBuild({ reveal: true, focus: true });
  }
}
function pick(slotKey, id){
  const st = S();
  if(st.timedOut) return;
  st.picks[slotKey] = id;
  let msg = "";
  if(slotKey === "rol" && st.picks.kenmerk){
    const k = item("kenmerken", st.picks.kenmerk);
    if(k && !compatible(st, "kenmerk", k)){
      delete st.picks.kenmerk;
      delete st.hands.kenmerk;
      msg = `„${k.titel}” past niet bij deze rol. Kies straks een nieuw kenmerk.`;
    } else if(st.hands.kenmerk && !handIsValid(st, "kenmerk")){
      delete st.hands.kenmerk;            // re-deal later, keep the (compatible) pick
      st.hands.kenmerk = [st.picks.kenmerk, ...deal(st, "kenmerk", [st.picks.kenmerk]).filter(x => x !== st.picks.kenmerk)].slice(0, 3);
    }
  }
  if(slotKey === "rol"){
    const r = item("rollen", id);
    if(st.leeftijd != null && (st.leeftijd < r.leeftijd[0] || st.leeftijd > r.leeftijd[1])) st.leeftijd = null;
  }
  save();
  renderStepper();
  const nxt = $("btnNext"); if(nxt) nxt.disabled = false;
  if(msg){ const n = $("stepNotice"); n.textContent = msg; n.hidden = false; announce(msg); }
}
function useJoker(){
  const st = S(), slot = SLOTS[st.step];
  if(!slot || st.joker || st.timedOut) return;
  st.joker = true;
  const old = st.hands[slot.key] || [];
  st.hands[slot.key] = deal(st, slot.key, old);
  if(st.picks[slot.key] && !st.hands[slot.key].includes(st.picks[slot.key])) delete st.picks[slot.key];
  save();
  const id = ++transitionId;
  renderBuild({ loading: true, label: "Nieuwe kaarten" });
  setTimeout(() => { if(id === transitionId){ renderBuild({ reveal: true, focus: true }); announce("Joker gebruikt. Kies een nieuwe kaart."); } }, CFG.dealMs);
}

/* ---------- rendering ---------- */
function cardIcon(category, id, size, className = ""){
  return `<svg class="persona-icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="icon-sprite.svg?v=${ASSET_VERSION}#${category}-${esc(id)}"></use></svg>`;
}

function chrome(){ $("demoBanner").hidden = mode !== "demo"; renderTimer(); }
function render(opts = {}){
  const st = S();
  $("demoBanner").hidden = mode !== "demo";
  if(st.phase === "start") renderStart();
  else if(st.phase === "build") renderBuild({ reveal: true, ...opts });
  else renderCard(opts);
  renderTimer();
}

function renderStart(){
  const min = minutesForStart();
  $("main").innerHTML = `
    <section class="start aik-reveal">
      <div>
        <h1 tabindex="-1" id="viewTitle">Bouw je persona</h1>
        <p class="start__lead">Een persona is een verzonnen persoon. Voor die persoon ontwerp jij.</p>
        <ol class="start__steps">
          <li><span>Kies <strong>4 keer 1 van 3 kaarten</strong>.</span></li>
          <li><span>Geef je persona een <strong>naam</strong>.</span></li>
          <li><span>Klik op <strong>Genereer</strong>.</span></li>
          <li><span>Zoek wat je persona <strong>nodig heeft</strong>.</span></li>
        </ol>
        <div class="row">
          <button class="button big" id="btnStart" type="button">Start</button>
          <button class="button secondary big" id="btnDemo" type="button">Demo</button>
        </div>
      </div>
      <aside class="panel">
        <h2>Spelregels</h2>
        <ul class="rules">
          <li><strong>${min} minuten</strong> om te kiezen.</li>
          <li>Tijd op? De app kiest voor jou.</li>
          <li><strong>1 joker</strong>: 3 nieuwe kaarten.</li>
          <li>Verzin een naam. Geen echte persoon.</li>
        </ul>
      </aside>
    </section>`;
  $("btnStart").addEventListener("click", startReal);
  $("btnDemo").addEventListener("click", startDemo);
}

function startReal(){
  mode = "real";
  real = fresh();
  real.phase = "build";
  real.totalMs = minutesForStart() * 60000;
  real.endsAt = Date.now() + real.totalMs;
  announcedMinute = false;
  save();
  $("main").innerHTML = "";
  chrome();
  go(0);
  startTimer();
}
function startDemo(){
  mode = "demo";
  demo = fresh();
  demo.phase = "build";
  demo.totalMs = minutesForStart() * 60000;
  $("main").innerHTML = "";
  chrome();
  go(0);
}
function leaveDemo(){
  mode = "real";
  demo = null;
  if(!real) real = load();
  render({ focus: true });
  startTimer();
}

function renderStepper(){
  const st = S();
  const wrap = $("stepper");
  if(!wrap) return;
  const miss = firstMissing(st);
  const reached = Math.max(st.step, miss === -1 ? IDENT : miss);
  wrap.querySelector("ol").innerHTML = STEP_LABELS.map((label, i) => {
    const s = SLOTS[i];
    const it = s ? slotItem(st, s.key) : null;
    const pickText = s ? (it ? it.titel : "nog niet gekozen") : (st.naam.trim() || "nog niet ingevuld");
    const disabled = st.timedOut ? i !== IDENT : i > reached;
    return `<li><button type="button" data-step="${i}" ${i === st.step ? 'aria-current="step"' : ""} ${disabled ? "disabled" : ""}>
        <span class="s-label">${i + 1}. ${esc(label)}</span>
        <span class="s-pick">${esc(pickText)}</span>
      </button></li>`;
  }).join("");
  wrap.querySelectorAll("button[data-step]").forEach(b => b.addEventListener("click", () => go(Number(b.dataset.step))));
  requestAnimationFrame(moveStepperBar);
}
let stepperBarPlaced = false;
function moveStepperBar(){
  const wrap = $("stepper"); if(!wrap) return;
  const cur = wrap.querySelector('[aria-current="step"]');
  const bar = wrap.querySelector(".stepper__bar");
  if(!cur || !bar) return;
  const a = cur.getBoundingClientRect(), b = wrap.getBoundingClientRect();
  if(!stepperBarPlaced){ bar.classList.add("no-anim"); }
  bar.style.width = `${a.width - 20}px`;
  bar.style.transform = `translate(${a.left - b.left + 10}px, ${a.top - b.top}px)`;
  if(!stepperBarPlaced){ void bar.offsetWidth; bar.classList.remove("no-anim"); stepperBarPlaced = true; }
}
addEventListener("resize", () => { const bar = document.querySelector(".stepper__bar"); if(bar){ bar.classList.add("no-anim"); moveStepperBar(); requestAnimationFrame(() => bar.classList.remove("no-anim")); } });

function renderBuild({ loading = false, reveal = false, focus = false, label = "Kaarten schudden" } = {}){
  const st = S();
  if(!$("stepper")){
    stepperBarPlaced = false;
    $("main").innerHTML = `
      <nav class="stepper" id="stepper" aria-label="Stappen"><span class="stepper__bar" aria-hidden="true"></span><ol></ol></nav>
      <div id="stepArea"></div>`;
  }
  renderStepper();
  const area = $("stepArea");
  const slot = SLOTS[st.step];

  if(loading && slot){
    area.setAttribute("aria-busy", "true");
    area.innerHTML = `
      <div class="step__head"><div><p class="step__kicker">${esc(slot.part)} · stap ${st.step + 1} van ${STEP_LABELS.length}</p><h1>${esc(slot.vraag)}</h1></div></div>
      <div class="loader">
        <p class="loader__line" role="status"><span class="aik-loader__dots" aria-hidden="true"><i></i><i></i><i></i></span>${esc(label)}…</p>
        <div class="hand__cards"><div class="aik-skeleton"></div><div class="aik-skeleton"></div><div class="aik-skeleton"></div></div>
      </div>`;
    return;
  }
  area.removeAttribute("aria-busy");

  if(slot && !handIsValid(st, slot.key)){ st.hands[slot.key] = deal(st, slot.key); save(); }
  if(!slot && firstMissing(st) !== -1){ st.step = firstMissing(st); save(); return renderBuild({ reveal, focus }); }
  if(slot){
    const hand = st.hands[slot.key].map(id => item(slot.cat, id)).filter(Boolean);
    area.innerHTML = `
      <div class="${reveal ? "aik-reveal" : ""}">
        <div class="step__head">
          <div><p class="step__kicker">${esc(slot.part)} · stap ${st.step + 1} van ${STEP_LABELS.length}</p>
          <h1 tabindex="-1" id="viewTitle">${esc(slot.vraag)}</h1></div>
        </div>
        <p class="notice" id="stepNotice" hidden></p>
        <fieldset class="hand">
          <legend class="sr-only">${esc(slot.label)}: kies 1 van ${hand.length} kaarten</legend>
          <div class="hand__cards">
            ${hand.map(it => `
              <label class="dcard cat-${slot.key}">
                <input type="radio" name="hand-${slot.key}" value="${esc(it.id)}" ${st.picks[slot.key] === it.id ? "checked" : ""} />
                <span class="dcard__badge" aria-hidden="true">${cardIcon(slot.key, it.id, 28)}</span>
                <span class="dcard__cat">${esc(slot.label)}</span>
                <span class="dcard__title">${esc(it.titel)}</span>
                <span class="dcard__text">${esc(it.kaarttekst)}</span>
                ${it.leeftijd ? `<span class="dcard__meta">${it.leeftijd[0]}–${it.leeftijd[1]} jaar</span>` : ""}
                <span class="dcard__chosen">Gekozen</span>
              </label>`).join("")}
          </div>
        </fieldset>
        <div class="step__nav">
          <button class="button secondary" id="btnJoker" type="button" ${st.joker ? "disabled" : ""}>${st.joker ? "Joker gebruikt" : "Joker: nieuwe kaarten"}</button>
          <div class="row">
            <button class="button secondary" id="btnPrev" type="button" ${st.step === 0 ? "disabled" : ""}>Vorige</button>
            <button class="button" id="btnNext" type="button" ${st.picks[slot.key] ? "" : "disabled"}>Volgende</button>
          </div>
        </div>
      </div>`;
    area.querySelectorAll(`input[name="hand-${slot.key}"]`).forEach(r => r.addEventListener("change", () => pick(slot.key, r.value)));
    $("btnJoker").addEventListener("click", useJoker);
    $("btnPrev").addEventListener("click", () => go(st.step - 1));
    $("btnNext").addEventListener("click", () => go(st.step + 1));
    if(pendingNotice){ const n = $("stepNotice"); n.textContent = pendingNotice; n.hidden = false; announce(pendingNotice); pendingNotice = ""; }
  } else {
    renderIdentity(area, reveal);
  }
  if(focus) $("viewTitle")?.focus();
}

function renderIdentity(area, reveal){
  const st = S();
  const rol = slotItem(st, "rol");
  const [lo, hi] = rol.leeftijd;
  if(st.leeftijd == null){ st.leeftijd = lo + rnd(hi - lo + 1); save(); }
  const locked = st.timedOut;
  area.innerHTML = `
    <div class="${reveal ? "aik-reveal" : ""}">
      <div class="step__head"><div><p class="step__kicker">Persona · stap ${IDENT + 1} van ${STEP_LABELS.length}</p>
        <h1 tabindex="-1" id="viewTitle">Hoe heet je persona?</h1></div></div>
      ${locked ? `<p class="notice is-time" role="status"><strong>Tijd is om!</strong> De app koos voor jou. Klik op Genereer.</p>` : ""}
      <div class="ident">
        <div class="panel">
          <div class="field">
            <label for="inpNaam">Naam</label>
            <input id="inpNaam" type="text" maxlength="20" autocomplete="off" value="${esc(st.naam)}" ${locked ? "disabled" : ""} aria-describedby="naamHint naamError" />
            <p class="hint" id="naamHint">Verzin een naam. Geen echte persoon.</p>
            <p class="formError" id="naamError" role="alert"></p>
          </div>
          <fieldset class="field">
            <legend>Voornaamwoord</legend>
            <div class="choice">
              ${["zij", "hij", "die"].map(v => `<label><input type="radio" name="vnw" value="${v}" ${st.vnw === v ? "checked" : ""} ${locked ? "disabled" : ""} /> ${v}</label>`).join("")}
            </div>
            <p class="formError" id="vnwError" role="alert"></p>
          </fieldset>
          <div class="field">
            <label for="inpLeeftijd">Leeftijd</label>
            <div class="range"><input id="inpLeeftijd" type="range" min="${lo}" max="${hi}" value="${st.leeftijd}" ${locked ? "disabled" : ""} /><output id="outLeeftijd" for="inpLeeftijd">${st.leeftijd} jaar</output></div>
          </div>
        </div>
        <div class="panel">
          <h2>Je kaarten</h2>
          <ul class="summary">
            ${SLOTS.map(s => {
              const pick = slotItem(st, s.key);
              return `<li><span class="summary__label">${esc(s.label)}</span><span>${pick ? cardIcon(s.key, pick.id, 16, "summary__icon") + esc(pick.titel) : "—"}</span></li>`;
            }).join("")}
          </ul>
        </div>
      </div>
      <div class="step__nav">
        <span></span>
        <div class="row">
          <button class="button secondary" id="btnPrev" type="button" ${locked ? "disabled" : ""}>Vorige</button>
          <button class="button big" id="btnGenerate" type="button">Genereer</button>
        </div>
      </div>
    </div>`;
  const naam = $("inpNaam");
  naam.addEventListener("input", () => { st.naam = naam.value.replace(/[^\p{L}\p{M}' -]/gu, ""); if(st.naam !== naam.value) naam.value = st.naam; naam.removeAttribute("aria-invalid"); $("naamError").textContent = ""; save(); renderStepper(); });
  area.querySelectorAll('input[name="vnw"]').forEach(r => r.addEventListener("change", () => { st.vnw = r.value; $("vnwError").textContent = ""; save(); }));
  const lf = $("inpLeeftijd");
  lf.addEventListener("input", () => { st.leeftijd = Number(lf.value); $("outLeeftijd").textContent = `${st.leeftijd} jaar`; save(); });
  $("btnPrev").addEventListener("click", () => go(IDENT - 1));
  $("btnGenerate").addEventListener("click", generate);
}

/* ---------- generate ---------- */
function generate(){
  const st = S();
  if(firstMissing(st) !== -1){ go(IDENT); return; }
  if(!st.timedOut){
    let bad = null;
    if(!st.naam.trim()){ $("naamError").textContent = "Kies een naam."; $("inpNaam").setAttribute("aria-invalid", "true"); bad = bad || $("inpNaam"); }
    if(!st.vnw){ $("vnwError").textContent = "Kies zij, hij of die."; bad = bad || document.querySelector('input[name="vnw"]'); }
    if(bad){ bad.focus(); return; }
  }
  st.naam = st.naam.trim();
  st.phase = "card";
  st.generatedAt = Date.now();
  stopTimer();
  save();                                  // never delay saving for the animation
  playGenerate(() => render({ focus: true, revealCard: true }));
}

function playGenerate(done){
  const st = S(), gen = $("gen");
  const n = SLOTS.length, spread = Math.min(118, (window.innerWidth * .9) / n);
  $("genCards").innerHTML = SLOTS.map((s, i) => {
    const pick = slotItem(st, s.key);
    const x = Math.round((i - (n - 1) / 2) * spread);
    const r = ((i - (n - 1) / 2) * 5).toFixed(1);
    const bg = ["#fff", "#A4C6D7", "#EEF3F6", "#fff"][i % 4];
    return `<span class="gen__card" style="--x:${x}px;--r:${r}deg;--bg-card:${bg};animation-delay:${i * 70}ms">
      ${pick ? cardIcon(s.key, pick.id, 32, "gen__icon") : ""}
      <span class="gen__title">${esc(pick?.titel || "")}</span>
    </span>`;
  }).join("");
  gen.hidden = false;
  gen.classList.remove("is-leaving");
  let finished = false, t;
  const finish = (fast) => {
    if(finished) return; finished = true; clearTimeout(t);
    ["keydown", "pointerdown"].forEach(e => removeEventListener(e, skip, true));
    gen.classList.add("is-leaving");
    done();
    setTimeout(() => { gen.hidden = true; }, fast ? 0 : 240);
  };
  const skip = (e) => { e.preventDefault(); e.stopPropagation(); finish(true); };
  ["keydown", "pointerdown"].forEach(e => addEventListener(e, skip, true));
  t = setTimeout(() => finish(false), 1700);
}

/* ---------- persona card + worksheet ---------- */
function cardData(st){
  const f = filler(st);
  const R = slotItem(st, "rol"), K = slotItem(st, "kenmerk"), F = slotItem(st, "functie"), L = slotItem(st, "locatie");
  return {                                  // same layout as content/check-content.mjs → card()
    R, K, F, L,
    dag: [R.routine, K.situatie].map(f).join(" "),
    zegt: f(K.citaat), doet: f(K.doet), denkt: f(R.denkt), voelt: f(K.voelt),
    mis: K.frustraties.map(f),             // one problem: both lines from the kenmerk, set in the brief's place
    sleutel: K.docent_behoeften || []
  };
}

function renderCard({ focus = false, revealCard = false } = {}){
  const st = S(), d = cardData(st), w = st.werk;
  $("main").innerHTML = `
    <div class="result ${revealCard ? "aik-reveal-slow" : ""}">
      <article class="pcard" aria-labelledby="viewTitle">
        <header class="pcard__head">
          <div class="pcard__avatar" aria-hidden="true">${esc(initials(st.naam))}
            <span class="pcard__role-badge">${cardIcon("rol", d.R.id, 18)}</span>
          </div>
          <div><h2 tabindex="-1" id="viewTitle">${esc(st.naam)}</h2><p>${st.leeftijd} jaar · ${esc(d.R.titel)} · ${esc(st.vnw)}</p></div>
        </header>
        <div class="pcard__brief">
          ${cardIcon("functie", d.F.id, 20, "pcard__functie-icon")}Opdracht: een ruimte voor <strong>${esc(d.F.titel)}</strong>
          <p class="brieftext">${esc(d.F.kaarttekst)}</p>
          <p class="later"><span>${cardIcon("locatie", d.L.id, 18, "pcard__locatie-icon")}Bouwplek (voor straks)</span> <strong>${esc(d.L.titel)}</strong> — ${esc(d.L.kaarttekst)}</p>
        </div>
        <div class="pcard__body">
          <section class="pcard__day"><h3>Over ${esc(st.naam)}</h3><p>${esc(d.dag)}</p></section>
          <div class="empathy">
            <section><h3>Zegt</h3><p>“${esc(d.zegt)}”</p></section>
            <section><h3>Doet</h3><p>${esc(d.doet)}</p></section>
            <section><h3>Denkt</h3><p>“${esc(d.denkt)}”</p></section>
            <section><h3>Voelt</h3><p>${esc(d.voelt)}</p></section>
          </div>
          <section class="pcard__issues"><h3>${cardIcon("kenmerk", d.K.id, 20, "pcard__kenmerk-icon")}Wat loopt mis?</h3><ul>${d.mis.map(x => `<li>${esc(x)}</li>`).join("")}</ul></section>
        </div>
      </article>

      <section class="work" aria-labelledby="workTitle">
        <h2 id="workTitle">Van persona naar probleem</h2>
        <fieldset class="panel probs">
          <legend><span class="stepno">Stap 1</span>Kies 1 probleem</legend>
          ${d.mis.map((m, i) => `<label><input type="radio" name="probleem" value="${i}" ${w.probleem === i ? "checked" : ""} /> <span>${esc(m)}</span></label>`).join("")}
          <div class="printval" data-pv="probleem"></div>
        </fieldset>
        <div class="panel">
          <p class="stepno">Stap 2</p>
          <h3>Wat heeft ${esc(st.naam)} nodig?</h3>
          ${w.behoeften.slice(0, 2).map((b, i) => `
            <div class="need">
              <div><label for="wNood${i}">Heeft nood aan…</label><input id="wNood${i}" type="text" data-b="${i}" data-f="nood" value="${esc(b.nood)}" /><div class="printval" data-pv="b${i}nood"></div></div>
              <div><label for="wOmdat${i}">…omdat…</label><input id="wOmdat${i}" type="text" data-b="${i}" data-f="omdat" value="${esc(b.omdat)}" /><div class="printval" data-pv="b${i}omdat"></div></div>
            </div>`).join("")}
        </div>
        <div class="panel">
          <p class="stepno">Stap 3</p>
          <label for="wHmw">Hoe kunnen we ${esc(st.naam)} helpen?</label>
          <textarea id="wHmw" data-w="hmw" placeholder="Hoe kunnen we ${esc(st.naam)} helpen om …">${esc(w.hmw)}</textarea>
          <div class="printval" data-pv="hmw"></div>
          <p class="saved" id="savedNote" aria-live="polite">${mode === "demo" ? "Demo: niets wordt bewaard." : "Wordt vanzelf bewaard."}</p>
        </div>
        <div class="row noprint">
          <button class="button" id="btnPrint" type="button">Afdrukken / PDF</button>
          ${mode === "demo" ? `<button class="button secondary" id="btnDemoAgain" type="button">Demo opnieuw</button><button class="button secondary" id="btnDemoExit" type="button">Stop demo</button>` : ""}
        </div>
        ${showKey ? `<aside class="teacherKey noprint" aria-label="Antwoordsleutel"><h3>Mogelijke behoeften (enkel voor de leerkracht)</h3><ul>${d.sleutel.map(x => `<li>${esc(x)}</li>`).join("")}</ul></aside>` : ""}
      </section>
    </div>`;

  let t;
  const saved = () => { if(mode !== "real") return; clearTimeout(t); save(); $("savedNote").textContent = "Bewaard."; t = setTimeout(() => { $("savedNote").textContent = "Wordt vanzelf bewaard."; }, 1500); };
  $("main").querySelectorAll("[data-w]").forEach(el => el.addEventListener("input", () => { st.werk[el.dataset.w] = el.value; syncPrint(); saved(); }));
  $("main").querySelectorAll("[data-b]").forEach(el => el.addEventListener("input", () => { st.werk.behoeften[Number(el.dataset.b)][el.dataset.f] = el.value; syncPrint(); saved(); }));
  $("main").querySelectorAll('input[name="probleem"]').forEach(el => el.addEventListener("change", () => { st.werk.probleem = Number(el.value); syncPrint(); saved(); }));
  $("btnPrint").addEventListener("click", () => window.print());
  $("btnDemoAgain")?.addEventListener("click", startDemo);
  $("btnDemoExit")?.addEventListener("click", leaveDemo);
  syncPrint();
  if(focus) $("viewTitle").focus();
}
function syncPrint(){
  const w = S().werk;
  const set = (k, v) => { const el = document.querySelector(`[data-pv="${k}"]`); if(el) el.textContent = v; };
  set("hmw", w.hmw);
  const st = S();
  set("probleem", st.phase === "card" && w.probleem != null ? cardData(st).mis[w.probleem] : "");
  w.behoeften.slice(0, 2).forEach((b, i) => { set(`b${i}nood`, b.nood); set(`b${i}omdat`, b.omdat); });
}

/* ---------- teacher menu ---------- */
function openTeacher(){
  const dlg = $("dlgTeacher");
  $("selMinutes").innerHTML = CFG.minutesOptions.map(m => `<option value="${m}" ${m === minutesForStart() ? "selected" : ""}>${m} minuten</option>`).join("");
  $("chkKey").checked = showKey;
  setTeacherView();
  dlg.showModal();
  (teacherUnlocked ? $("selMinutes") : $("inpPass")).focus();
}
function setTeacherView(){
  $("teacherLocked").hidden = teacherUnlocked;
  $("teacherOpen").hidden = !teacherUnlocked;
  $("btnUnlock").hidden = teacherUnlocked;
  $("extendRow").hidden = !(mode === "real" && real.phase === "build" && !real.timedOut);
  $("passError").textContent = "";
  $("inpPass").value = "";
}
function unlock(){
  if($("inpPass").value === CFG.password){ teacherUnlocked = true; setTeacherView(); $("selMinutes").focus(); }
  else { $("passError").textContent = "Wachtwoord fout."; $("inpPass").select(); }
}
function bindTeacher(){
  $("btnTeacher").addEventListener("click", openTeacher);
  $("btnTeacherClose").addEventListener("click", () => $("dlgTeacher").close());
  $("btnUnlock").addEventListener("click", unlock);
  $("inpPass").addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); unlock(); } });
  $("teacherForm").addEventListener("submit", e => e.preventDefault());
  $("selMinutes").addEventListener("change", () => {
    const s = settings(); s.minutes = Number($("selMinutes").value); saveSettings(s);
    if(S().phase === "start") renderStart();
  });
  $("extendRow").addEventListener("click", e => {
    const b = e.target.closest("[data-extend]"); if(!b || mode !== "real" || !real.endsAt) return;
    const add = Number(b.dataset.extend) * 60000;
    real.endsAt += add; real.totalMs += add; announcedMinute = false; save(); renderTimer();
    announce(`De tijd is verlengd met ${b.dataset.extend} ${b.dataset.extend === "1" ? "minuut" : "minuten"}.`);
  });
  $("chkKey").addEventListener("change", () => { showKey = $("chkKey").checked; if(S().phase === "card") renderCard(); });
  $("btnReset").addEventListener("click", () => {
    if(!confirm("De persona en de antwoorden op dit toestel worden gewist. Doorgaan?")) return;
    stopTimer();
    real = fresh(); mode = "real"; demo = null; save();
    $("dlgTeacher").close();
    render({ focus: true });
  });
  $("dlgTeacher").addEventListener("close", () => { $("btnTeacher").focus(); });
}

/* ---------- boot ---------- */
async function boot(){
  bindTeacher();
  // ?minuten=N sets the time for this device (handy to share one link with the class)
  const q = Number(new URLSearchParams(location.search).get("minuten"));
  if(q >= 1 && q <= 30){ const s = settings(); s.minutes = Math.round(q); saveSettings(s); }
  try {
    const res = await fetch(CFG.contentUrl, { cache: "no-cache" });
    if(!res.ok) throw new Error(res.status);
    C = await res.json();
  } catch(e) {
    $("main").innerHTML = `<div class="errorBox" role="alert"><h1>De kaarten laden niet</h1>
      <p>Vraag hulp aan je leerkracht.</p><p class="note">Open de pagina via http(s), niet als bestand.</p></div>`;
    return;
  }
  real = load();
  if(real.step > IDENT) real.step = IDENT;
  // Repair: picks that no longer exist in the content (content edited between sessions)
  for(const s of SLOTS){
    if(real.picks[s.key] && !item(s.cat, real.picks[s.key])){ delete real.picks[s.key]; delete real.hands[s.key]; if(real.phase === "card") real.phase = "build"; }
  }
  render();
  if(real.phase === "build") startTimer();
}
document.addEventListener("dt:launch-closed", () => { if(!$("dlgTeacher").open) $("viewTitle")?.focus(); });
boot();
