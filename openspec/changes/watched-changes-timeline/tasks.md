# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Hook

- [ ] 1.1 Unit first (D1): with Log changes on and the Events layer recording, one change adds one row with title, component, `from`/`to` previews and bounded values; recording off or Events off adds none; a 10 000-item array value is bounded; with Break on change the row is pushed before the pause.
- [ ] 1.2 Implement D1 (`onChange` in `property-watch.ts`, `recordChange` in `timeline.ts`, wiring in `install.ts`).

## 2. Panel

- [ ] 2.1 Unit first (D2): a watched-change row reads "Change" with `1 → 2`; its detail shows the old and new values; the Events chip title names watched changes.
- [ ] 2.2 Implement D2.

## 3. Close

- [ ] 3.1 E2E: on the v2 fixture turn on Log changes for the counter's `value`, record, click + twice: two Change rows `1 → 2` and `2 → 3`; Aurelia 1 the same, three times.
- [ ] 3.2 User guide and Antora page (Timeline Events layer and Watch section).
- [ ] 3.3 E2E: `timeline`, `property-watch`, `property-watch-devtools` specs green.
- [ ] 3.4 Sync specs `timeline-recording`, `timeline-tab-ui`; `openspec validate watched-changes-timeline --strict`.
- [ ] 3.5 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 3.6 `bun run build` so `dist/` is current.
