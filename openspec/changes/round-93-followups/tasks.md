## 1. Red tests
- [x] 1.1 Palette opened twice: Escape, Enter, a press outside, empty field
- [x] 1.2 D4 on Aurelia 1; a tag with a RegExp character; no `sanitize` call while only Track updates is on
- [x] 1.3 D5 with a late selection report; watch keeper waits 100, 200, 400, 800, 1000 ms
## 2. Build
- [x] 2.1 Palette and `mark` rule
- [x] 2.2 D4, sanitizing, unregistered elements (measure hook bytes)
- [x] 2.3 D5. Cause: DevTools selects an element of the new document itself (`<body>` or the remembered one), and the panel also reads `$0` again when detection goes from checking to detected. Both end in `onElementPicked()`, whose `followShell()` drops the tree's selection. On a slow page they come after the restore. Shown by a unit test, not yet seen in a browser. Fix: for 5 s after the restore (or a pick during it) the panel ignores element reports while it is shown, because the user cannot pick in Elements then
- [x] 2.4 Watch keeper, `moveTo()`, comment, attribute badge, i18n divider, `links()`. Chain of 300 getters alone in Bun: 146 to 187 ms before (warm), 79 to 100 ms after
- [x] 2.5 Docs: `enhance()` on Aurelia 1 in overview.adoc, the missing watch limit in components.adoc. The Memory row of one-guide/comparison.md stays: that change is archived
- [x] 2.6 e2e specs for the palette (two openings) and D5, written, not run
- [x] 2.7 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-plugins.js, prehook.js, panel.js and panel.css: 258,986 (+29), 16,707, 3,714, 516,814 (+187), 112,374 (+72)
## 3. QA
- [x] 3.1 The orchestrator's commits of 2026-12-24 in the real panel: graph icon per row, amber warnings, Expand all in every tree, short Reactivity rows, "(3)" behind section titles (accessible name in Chrome, light theme, 280 px); update e2e specs that expect the old look
- [x] 3.2 D5 with SLOW=4 on both fixtures
