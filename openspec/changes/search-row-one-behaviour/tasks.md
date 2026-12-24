## 1. Shared row
- [x] 1.1 Red tests: one table-driven spec over every pane for Escape, Escape again, ArrowDown, Enter, Shift+Enter, Ctrl+F, `/`
- [x] 1.2 Keyboard and Find focus in `search-row`; remove the tabs' handlers
- [x] 1.3 Icon position per pane by `--search-edge`; narrow rules; no invisible control between two visible ones
## 2. Panes
- [x] 2.1 Components (chip, shared expand button or the reason why not), inspector, Elements pane, palette look
- [x] 2.2 Services, Resources, Router, Messaging (Framework, debounce in Messages)
- [x] 2.3 Store ("Filter state", `@init`), i18n (regex, "Untranslated only"), Timeline, Profiler (chips above)
- [x] 2.4 Matches marked in Resources, Timeline, Messages, Store log and i18n names
## 3. Finish
- [x] 3.1 e2e: every pane at 280 px and wide, Components with Track updates on, forced colours; written, not run
- [x] 3.2 Panel basics and shortcuts pages; Antora page and CHANGELOG (Unreleased); main specs in sync
- [x] 3.3 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-plugins.js, prehook.js, panel.js and panel.css
- [ ] 3.4 UX expert compares all panes with the contact sheets before the commit
## 4. QA
- [x] 4.1 `r94-after-search-*` pictures and contact sheets, light and dark
