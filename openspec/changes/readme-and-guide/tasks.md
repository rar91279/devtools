# Tasks

Docs only. No build or e2e beyond reading the RC1 build through the existing docs screenshots. One commit per file group.

## 1. README and TODO

- [x] 1.1 README per D1; `grep -n "WIP\|six tabs" README.md` empty.
- [x] 1.2 Delete `TODO.md` (D4) unless the user answered no.

## 2. Guide (one line per section; tick with the build commit it was read against)

- [x] 2.1 Install, Open the inspector, Detection notices Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.2 Components tab; Highlight, picker and reveal; Apps in iframes Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.3 Timeline tab Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.4 Profiler tab Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.5 Memory tab Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.6 Router tab Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.7 Services tab Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.8 Store tab Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.9 Messaging tab Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.10 Plugins Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.11 Elements pane Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.12 Settings; Keyboard shortcuts; Narrow layouts; Opting out Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.13 Aurelia 1 differences Read against `45d59af` (2.0.0-rc.1 build).
- [x] 2.14 Known limitations (D2) and Troubleshooting Read against `45d59af` (2.0.0-rc.1 build).

## 3. Antora, CLAUDE.md, links

- [x] 3.1 Antora pages per D3; the diff script shows prose equal.
- [x] 3.2 `CLAUDE.md` Key Files and Build Output match the tree (round 20 modules and `src/sidebar/styles/`).
- [x] 3.3 Link check per D5 green.

## 4. Close

- [x] 4.1 `openspec validate readme-and-guide --strict`.
- [x] 4.2 Senior Engineer review (reads README and Known limitations): approve, 2 findings, none actionable.
