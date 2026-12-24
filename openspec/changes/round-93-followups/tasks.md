## 1. Red tests
- [ ] 1.1 Palette opened twice: Escape, Enter, a press outside, empty field
- [ ] 1.2 D4 on Aurelia 1; a tag with a RegExp character; no `sanitize` call while only Track updates is on
- [ ] 1.3 D5 with a late selection report; watch keeper waits 100, 200, 400, 800, 1000 ms
## 2. Build
- [ ] 2.1 Palette and `mark` rule
- [ ] 2.2 D4, sanitizing, unregistered elements (measure hook bytes)
- [ ] 2.3 D5, with the cause written here
- [ ] 2.4 Watch keeper, `moveTo()`, comment, attribute badge, i18n divider, `links()`
- [ ] 2.5 Docs: `enhance()` on Aurelia 1 in overview.adoc, the missing watch limit in components.adoc
- [ ] 2.6 e2e specs for the palette (two openings) and D5, written, not run
- [ ] 2.7 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-plugins.js, prehook.js, panel.js and panel.css
## 3. QA
- [ ] 3.1 The orchestrator's commits of 2026-12-24 in the real panel: graph icon per row, amber warnings, Expand all in every tree, short Reactivity rows, "(3)" behind section titles (accessible name in Chrome, light theme, 280 px); update e2e specs that expect the old look
- [ ] 3.2 D5 with SLOW=4 on both fixtures
