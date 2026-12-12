# Design Thinking

Tools voor "inleven en begrijpen" (12-jarigen).

## Twee tools

- `persona/` is de Persona-bouwer. Je kiest in 5 stappen een rol, kenmerk, functie, locatie en naam. Telkens kies je 1 van 3 kaarten, je hebt 1 joker en een timer van 5 minuten. Met "genereer" krijg je een personakaart met één probleem en het werkblad "Kies 1 probleem". Afdrukken of PDF kan, er is een demo-modus en een leerkrachtmenu.
- `index.html` is de oudere kaarten-shuffler (klasmodus/demo, kaarten uit `SVG/`).

## Lokaal starten

Draai in de projectmap `python3 -m http.server 8000` en open http://localhost:8000/persona/ (niet via file://).

## Tijd instellen voor de klas

Gebruik een link met `?minuten=7`.

## Inhoud aanpassen

- Inhoud: `content/persona-content.json`
- Regels: `content/persona-model.md`
- Controle: `node content/check-content.mjs content/persona-content.json`

## Iconen

- Spec: `design/icons.yaml`
- Controle: `node design/check-icons.mjs --complete`
- Sprite opnieuw bouwen: `node design/build-icon-sprite.mjs > persona/icon-sprite.svg`
- Preview: http://localhost:8000/design/icons-preview.html

## Na elke wijziging aan persona/

Verhoog `?v=` in `persona/index.html` én `ASSET_VERSION` in `persona/persona.js`.

## Mappen

- `SVG/`: kaarten van de oude tool
- `Afbeeldingen/`: bronillustraties (niet gebruikt door de apps; voor latere portretten/achtergronden)
- `assets/favicon.png`

© 2026 Robbe Wulgaert · AI in de Klas · aiindeklas.be
