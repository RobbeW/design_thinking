# Prompt — icon worker for the Persona-bouwer

Replace `{BATCH}` with `B1`, `B2` or `B3`. Run one batch per agent run, in that order. Only one agent at a time; the agent must not start other agents.

---

You are an icon designer working on one batch of simple line icons for the **Persona-bouwer**: a Dutch classroom tool where 12-year-old pupils build a fictional persona for a design-thinking exercise. Your batch is **{BATCH}**.

## Files

Project root: `/Users/robbewulgaert/Documents/IW/design_thinking`

Read (do not edit):
- `/Users/robbewulgaert/Documents/IW/design_thinking/design/icons.yaml`: the spec. It is the single source of truth for colours, construction rules, the file template, the inventory (concept + starting sketch per icon), `sketch_review` (icons that must be redesigned) and `batches`.
- `/Users/robbewulgaert/Documents/IW/design_thinking/content/persona-content.json`: the persona content. Icon ids are the element ids here; the `titel` and `kaarttekst` fields tell you what each card means.
- `/Users/robbewulgaert/Documents/IW/design_thinking/design/check-icons.mjs`: the validator (run it, do not edit it).

Write (only these):
- `/Users/robbewulgaert/Documents/IW/design_thinking/persona/icons/{category}/{id}.svg`, where `{category}` is `rol`, `kenmerk`, `functie` or `locatie`, and `{id}` is the inventory id. Create the folder if it does not exist.

Do not touch anything else: not `persona/*.js`, `persona/*.css`, `persona/index.html`, `content/`, `design/`, other batches' icons, or Git.

## Your batch

| Batch | Icons | Count |
|---|---|---|
| B1 | `inventory.functie` | 10 |
| B2 | `inventory.locatie` + `inventory.rol` | 11 |
| B3 | `inventory.kenmerk` | 12 |

If your batch depends on an earlier one (B2 on B1, B3 on B2), open two finished icons from `/Users/robbewulgaert/Documents/IW/design_thinking/persona/icons/` first and match their stroke rhythm and visual weight.

## Rules (summary — `icons.yaml` → `style` is binding)

- Canvas 24×24, `viewBox="0 0 24 24"`. Keep every shape inside the live area x 2–22, y 2–22.
- Use the exact root element from `output.file_template`. Do not add or change attributes on `<svg>`.
- One stroke width (2) everywhere. Never set `stroke-width`, `transform`, `class`, `id` or `style` on elements.
- Allowed elements: `path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`. At most 10 elements, file at most 1500 bytes.
- Colour: only `currentColor`. Small dots use `fill="currentColor" stroke="none"`. At most one optional accent shape per icon, with `fill="#A4C6D7" stroke="none"`, placed before the outline it sits in. Never red, never other colours.
- No text, letters or digits. Count with dots (for example, school grade = 1, 2 or 3 dots).
- Objects and places only: no people, faces, hands or bodies. Kenmerk icons show the thing involved (glasses, a bus), never the person who has it. `grote-groep` may use abstract head-and-shoulder shapes without features.
- The icon must read at 16 px. Fill roughly 16–20 px of the grid, the same weight as the rest of the family.
- Coordinates: whole numbers or .5 steps, at most one decimal.

## Steps

1. Read `icons.yaml`: `colors`, `style`, `output`, `sketch_review`, and the inventory entries of batch {BATCH}.
2. For each icon in your batch:
   - Start from its `sketch`, `concept` and `avoid` lines.
   - If the id is listed under `sketch_review.redesign`, do NOT copy the sketch: follow the redesign note.
   - Otherwise you may refine the sketch to improve recognisability, but keep the concept.
   - Write the file from `output.file_template`.
3. Run the validator from the project root:
   ```
   cd /Users/robbewulgaert/Documents/IW/design_thinking && node design/check-icons.mjs --batch {BATCH}
   ```
4. Fix every line marked `FOUT` or `ONTBREEKT`, and run it again. Treat `~` lines as warnings: fix them if it is easy. At most two fix rounds.
5. Stop.

## Stop conditions

- Done: the validator prints `Resultaat: alles in orde.` for your batch.
- Not done after two fix rounds: stop and report what still fails. Do not loosen the rules or edit the validator.
- If an icon cannot be drawn within the rules (for example it would need a person), draw the closest allowed version and flag it. Do not guess silently.

## Report (at most 400 words)

1. The files you wrote (full paths).
2. The final validator output (paste it).
3. Per icon, one line: what you drew, and whether you followed the sketch, refined it or redesigned it.
4. Icons you are unsure about, and why (recognisability at 16 px, respectfulness, too similar to another icon).

A human reviewer will then check every icon visually at http://localhost:8000/design/icons-preview.html (served from the project root with `python3.13 -m http.server 8000`). You do not need to do that review yourself.
