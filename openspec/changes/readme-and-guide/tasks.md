# Tasks

Docs only. No build or e2e beyond reading the RC1 build through the existing docs screenshots. One commit per file group.

## 1. README and TODO

- [ ] 1.1 README per D1; `grep -n "WIP\|six tabs" README.md` empty.
- [ ] 1.2 Delete `TODO.md` (D4) unless the user answered no.

## 2. Guide (one line per section; tick with the build commit it was read against)

- [ ] 2.1 Install, Open the inspector, Detection notices
- [ ] 2.2 Components tab; Highlight, picker and reveal; Apps in iframes
- [ ] 2.3 Timeline tab
- [ ] 2.4 Profiler tab
- [ ] 2.5 Memory tab
- [ ] 2.6 Router tab
- [ ] 2.7 Services tab
- [ ] 2.8 Store tab
- [ ] 2.9 Messaging tab
- [ ] 2.10 Plugins
- [ ] 2.11 Elements pane
- [ ] 2.12 Settings; Keyboard shortcuts; Narrow layouts; Opting out
- [ ] 2.13 Aurelia 1 differences
- [ ] 2.14 Known limitations (D2) and Troubleshooting

## 3. Antora, CLAUDE.md, links

- [ ] 3.1 Antora pages per D3; the diff script shows prose equal.
- [ ] 3.2 `CLAUDE.md` Key Files and Build Output match the tree (round 20 modules and `src/sidebar/styles/`).
- [ ] 3.3 Link check per D5 green.

## 4. Close

- [ ] 4.1 `openspec validate readme-and-guide --strict`.
- [ ] 4.2 Senior Engineer review (reads README and Known limitations).
