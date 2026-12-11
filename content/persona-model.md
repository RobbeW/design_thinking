# Persona builder — content model (draft v4, 2026-12-11: one problem per card, five steps, short version for 12-year-olds)

Status: **draft for review** — all elements written and shortened for 12-year-olds (8 rollen, 12 kenmerken; Karakter and Drijfveer removed in v3 to keep five steps in five minutes). Data: [`persona-content.json`](persona-content.json). Check: `node content/check-content.mjs content/persona-content.json` (add `--stil` for the summary only).

## 1. Purpose and scope

Students build a fictional persona and receive a persona card. From that card they extract needs and formulate the problem. The tool covers **inleven en begrijpen** only (empathise + define). It ends at a "Hoe kunnen we …?" question; designing the solution is a later lesson step, outside the tool.

The assignment behind the cards stays the same: *design a new school space*. Two kinds of cards:

| Part | Slots | Role on the card |
|---|---|---|
| **Persona** — who | Rol, Kenmerk + name, pronoun, age | The person students try to understand. |
| **Ontwerpopdracht** — the brief | Functie (the old MODIFIER deck), Locatie | What and where they will design. Existing card texts are reused as is. |

The persona's day takes place in **today's school**.

**One problem per card (v4).** Every card carries one design problem: the kenmerk, set in the place where the brief's activity happens today ("In de refter…", "In het labo…"). The rol is context only (who, their day, a thought). A 12-year-old can then isolate one problem instead of juggling unrelated ones.

**The location is for later.** Ter zee, in de lucht and ter land are constraints for the solution, which belongs to the next phase (ideation). The card shows it as "Bouwplek (voor straks)", visibly apart from the problem.

## 2. Build flow (student laptop)

1. **Demo** — the teacher shows the whole flow on the board with a fixed example persona, including the step after it: reading the card and finding needs.
2. **Draft** — per slot the app deals **3 cards from that category; the student keeps 1**. Five steps: Rol → Kenmerk → Functie → Locatie → name, pronoun and age.
   - A hand never contains cards excluded by an earlier pick (see `uitsluiten`).
   - Fewer than 3 compatible cards left: show what is available.
   - Optional "joker": once per round, a student may swap a whole hand.
3. **Timer** — one visible 5:00 timer for the whole build. The teacher can change, pause or extend it. At 0:00 every empty slot gets a random card **from its current hand** (or from the full deck when it was not dealt yet); an empty name gets a name from a list.
4. **Generate** — button with an animation; the cards combine into the persona card. After generating, the persona is locked (teacher password to reset).
5. **Persona card** — shown full screen, exportable (PNG/PDF) for the next lesson step.

Name, pronoun and age are student choices: cheap agency with a lot of ownership. Guidance on screen: *"Verzin een naam. Geen naam van iemand die je kent."* Age is limited to the role's range.

## 3. Categories and fields

Students see `titel` and `kaarttekst` while drafting. All other fields only appear on the generated card (or never, for `docent_*`).

### Rol — who the persona is in school
| Field | Use | Rules |
|---|---|---|
| `titel`, `kaarttekst` | Draft card | Generic role. |
| `leeftijd` | Age range [min, max] | |
| `routine` | Card: first sentence of "Over {naam}" | Starts with `{Naam}`. |
| `denkt` | Card: Denkt | First person, a thought that fits the role. |

Only roles that **several people** in a school have: no directeur, conciërge, schoolverpleegkundige or similar single-holder roles. Every persona must stay fictional and unrecognisable.

### Kenmerk — a situation that shapes how the persona experiences school
| Field | Use | Rules |
|---|---|---|
| `titel`, `kaarttekst` | Draft card | Describe the situation, not a diagnosis as identity ("Ziet wazig", not "Slechtziende"). |
| `situatie` | Card: dag | |
| `doet`, `voelt` | Card: Doet, Voelt (one line each) | |
| `frustraties` | Card: Wat loopt mis (both lines) | Exactly two observations of the same problem. Both start with `{Plek}`, so they happen where the brief's activity happens today. Must read well in all 10 places and for every role. |
| `citaat` | Card: Zegt | Spoken language, ≤ 12 words, a feeling or experience, not a demand. |
| `uitsluiten.rollen` | Draft rule | Roles this kenmerk must not be dealt with. |
| `docent_behoeften` | Teacher key only | The needs students could find. Never shown to students. |

Not only impairments: also practical and social situations (long commute, new at school, works after school, cares for a sibling, top sport, …) so that not every persona is defined by a limitation.

### Functie — the old MODIFIER deck (10 cards, texts reused)
Fields: `titel`, `kaarttekst` (one line, ≤ 10 words, on the draft card and the persona card), `uitleg` (the original card text; kept for teachers, not shown to students), `type` (`activiteit` or `kwaliteit`), `plek` (where this happens in today's school, such as "in het labo" or "in de refter"; every frustration starts with it). A place works for every role, also for a teacher or a cleaner, where an activity ("tijdens een proef") would not.

### Locatie — the old LOCATIE deck (3 cards, texts reused)
Fields: `titel`, `kaarttekst` (one line), `uitleg` (the original card text; kept for teachers, not shown to students). Brief only.

## 4. The persona card

| Section | Built from |
|---|---|
| Kop | `{Naam}`, `{leeftijd}` jaar — `rol.titel` (+ portrait, later) |
| Opdracht | "een ruimte voor `functie.titel`" + `functie.kaarttekst` |
| Bouwplek (voor straks) | `locatie.titel` — `locatie.kaarttekst`, set apart below the brief |
| Over {naam} | `rol.routine` + `kenmerk.situatie` |
| Zegt | `kenmerk.citaat` |
| Doet | `kenmerk.doet` |
| Denkt | `rol.denkt` |
| Voelt | `kenmerk.voelt` |
| Wat loopt mis | both `kenmerk.frustraties` (one problem) |

Zegt / Doet / Denkt / Voelt are the four quadrants of an empathy map, so the card feeds straight into one. Maximum card text: **110 words** for the card body, without the brief line (current maximum: 86). Written for 12-year-olds: tl;dr.

Next to the card, the worksheet guides the define step:
1. **Kies 1 probleem** — the student ticks one of the two "Wat loopt mis" lines. This trains choosing, the core of defining.
2. **Wat heeft {naam} nodig?** — two rows *"Heeft nood aan … omdat …"*.
3. **Hoe kunnen we {naam} helpen?** — the problem statement. The location is not part of it yet.

## 5. Tokens

| Token | Becomes | Example (zij / hij / die) |
|---|---|---|
| `{naam}` / `{Naam}` | the chosen name | Noor |
| `{vnw}` | subject pronoun | zij / hij / die |
| `{bez}` | possessive | haar / zijn / hun |
| `{obj}` | object | haar / hem / hen |
| `{plek}` / `{Plek}` | `functie.plek` | in het labo |

A capitalised token is capitalised in the output. "Die" takes a singular verb ("die ziet").

## 6. Writing rules

1. **Observations, not needs.** Frustrations describe what happens, never what is missing: "De kasten zijn zo hoog dat {vnw} telkens iemand moet vragen", not "{vnw} heeft nood aan lagere kasten". No "heeft nood aan", "nodig", "zou helpen", "oplossing".
2. **No solution hints.** The card must not point to a design answer.
3. **Fits every role.** Read each fragment once with a pupil and once with a teacher. Use "de anderen" instead of "de klas" or "de collega's". If it really does not fit, add an exclusion.
4. **No movement or senses outside the kenmerk.** Avoid staan, lopen, fietsen, de trap nemen, kleine letters lezen in rol and functie fragments: they would clash with kenmerken like a wheelchair or poor sight.
5. **Pronoun tokens only**, never hij/zij directly, and **no sentence starts with `{Vnw}`, `{Bez}` or `{Obj}`**: "Die verplaatst zich …" reads like "that one", "Hun tas …" like "their bag". Start with a time or place instead ("Op school verplaatst {vnw} zich …"). No tokens in `titel` or `kaarttekst`: the pronoun is not chosen yet while drafting.
6. **Language for 12-year-olds:** short and concrete, present tense, **≤ 12 words per sentence**, **≤ 10 words** on a draft card (`kaarttekst`).
7. **Respect:** situations, not labels; no pity framing. (The `sterkte` line was removed in v4 to keep the card short; keep the tone respectful in the other lines.)
8. **Fictional:** no real names, no single-holder roles, no recognisable staff or pupils.

The check script tests rules 1, 5 and 6, leftover tokens, card length, unknown exclusions, hand sizes per role, and flags movement or sense words outside a kenmerk (rule 4; false positives possible). Rules 2, 3, 7 and 8 need a human read.

## 7. Amounts

| Category | Target | Fragments per element | Fragments |
|---|---|---|---|
| Rol | 8 | 3 | ~24 |
| Kenmerk | 12 | 8 | ~96 |
| Functie | 10 (exist) | 2 new (`kaarttekst`, `plek`) | 20 |
| Locatie | 3 (exist) | 1 new (`kaarttekst`) | 3 |

About **145 fragments**, all written (v4). With the exclusions that gives **91 role × kenmerk combinations** × 3 pronouns and a free name, plus 30 different briefs: about 2,700 different cards. With 3-card hands, these deck sizes keep hands varied across a class of 25–30.

## 8. Images (later)

Only two categories get pictures; the rest uses text and a small icon:
- **Rol:** one portrait per role (8). Open: how a portrait handles the student's chosen pronoun (neutral portrait, or 2–3 portraits per role to pick from).
- **Locatie:** the existing location illustrations, re-exported without text.
- **Functie:** the existing illustrations or an icon.
- **Kenmerk:** icon only, carefully chosen (no "disability" imagery as identity).

## 9. Worked examples (generated by the check script)

**Noor, 13 jaar — Leerling eerste graad** (zij) · Opdracht: een ruimte voor STEAM · Bouwplek (voor straks): In de lucht
- *Over Noor:* Noor zit in het eerste jaar en is een van de jongsten. Ook met bril ziet zij alles een beetje wazig.
- *Zegt:* “Ik zie dát er iets op het bord staat, niet wát.” · *Doet:* Zit vooraan en buigt zich dicht over het werkblad. · *Denkt:* “Waar was dat lokaal ook alweer?” · *Voelt:* Wordt moe en gespannen in drukke, donkere lokalen.
- *Wat loopt mis:* In het labo hangt alle info op een klein scherm achteraan. · In het labo hangen zoveel affiches dat zij de nooduitgang niet vindt.

**Sam, 41 jaar — Leerkracht praktijkvak** (die) · Opdracht: een ruimte voor Pauze · Bouwplek (voor straks): Ter land
- *Over Sam:* Sam geeft een praktijkvak aan groepen van twintig leerlingen. Op school rijdt die in een rolstoel van lokaal naar lokaal.
- *Zegt:* “Iedereen moet altijd opschuiven als ik binnenkom. Dat voelt raar.” · *Doet:* Neemt de lift als de anderen de trap nemen. · *Denkt:* “Is alles klaar voor de volgende groep?” · *Voelt:* Voelt zich buitengesloten als die als laatste binnenkomt.
- *Wat loopt mis:* In de refter staan de tafels zo dicht dat die er niet door kan. · In de refter staat alles in hoge kasten, buiten hun bereik.

## 10. Where the existing personas went

| Old card | Becomes |
|---|---|
| PERSONA 1 Febe | Rol *Leerling eerste graad* |
| PERSONA 2 Yara | Kenmerk *Gebruikt een rolstoel* |
| PERSONA 3 Milan | Kenmerk *Ziet wazig* |
| PERSONA 4 Mevr. Jacobs | Rol *Leerkracht praktijkvak* |
| PERSONA 5 Directeur Degrave | Removed (depicted the principal) |

## 11. All elements (v3)

\* = based on an existing persona card.

| Category | Elements |
|---|---|
| Rol (8) | Leerling eerste graad\* · Leerling tweede graad · Leerling derde graad · Leerling in de onthaalklas · Leerkracht praktijkvak\* · Leerkracht algemeen vak · Leerlingbegeleider · Medewerker onderhoudsploeg |
| Kenmerk (12) | Gebruikt een rolstoel\* · Ziet wazig\* · Hoort minder goed · Snel overprikkeld · Leest traag · Woont ver van school · Is nieuw op school · Zorgt thuis voor iemand · Doet aan topsport · Moet veel bewegen · Heeft diabetes · Loopt tijdelijk met krukken |

Exclusions: *Is nieuw op school* is never dealt with *Leerling in de onthaalklas* (they overlap); *Doet aan topsport* only with pupil roles.

**Review checklist for the teacher:** read each kenmerk with an adult role and a pupil role; check that no frustration points to a solution; check that every element is respectful and recognisable for your pupils without describing anyone real; check the `docent_behoeften` answer key.

## 12. Open decisions

The prototype in `persona/` (2026-12-11) uses these defaults until you decide otherwise: persona before brief; worksheet in the app with print/PDF; teacher overview by collecting the PDFs; initials instead of portraits; joker on (1×).


1. **Brief before or after the persona?** Proposed: persona first, so students do not tailor the persona to the brief. Alternative: the teacher sets one brief for the whole class.
2. **Needs work:** in-app fields with export, or a printed sheet next to the card?
3. **Teacher overview** without a server: students hand in an export, or the teacher walks around?
4. **Portraits and pronouns** (see §8).
5. **Joker** (swap one hand): yes or no?
6. **Language of this document:** it can be translated to Dutch for colleagues.
