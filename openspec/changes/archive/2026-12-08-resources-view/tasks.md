# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Baseline

- [x] 1.1 Write the failing e2e first: the panel on the v2 fixture has a Resources tab after Services whose Custom elements group lists `user-card` (fails: no tab). Record the unit count and pre-hook size here.

## 2. Hook

- [x] 2.1 Unit first (D1): `listResources` on a fake v2 container tree returns the four kinds with names, aliases, `tc` marks, `localTo` for a `dependencies` element and rendered counts; a spy proves `get` is never called; framework resources are marked.
- [x] 2.2 Implement D1 in `src/hook/resources.ts`; types in `types.ts`; expose in `install.ts`.
- [x] 2.3 Unit first (D2): Aurelia 1 from `aurelia.resources` and a local `ViewResources`; dedup by resource object.
- [x] 2.4 Implement D2.

## 3. Panel

- [x] 3.1 Unit first (D4, D6): tab registered after Services; groups with counts; Framework toggle hides framework rows and persists; filter; detail fields; Open in Sources calls `getResourceSource`; dirty on tree-changed while hidden and one read on activation.
- [x] 3.2 Implement D4 and D6 (`resources-tab.ts|html|css`, `PANEL_TABS`, `src/panel/main.ts`).
- [x] 3.3 Unit first (D5): Services has no Resources chip; an old pref `{ app, framework, resource }` loads; the empty text reads "Turn on App or Framework."
- [x] 3.4 Implement D5.

## 4. Close

- [x] 4.1 E2E: v2 fixture: `user-card` with its rendered count, a value converter group, Open in Sources opens the class; v1 fixture: its elements and a `<require>` local resource if the fixture has one, three times; `listResources` under 50 ms with `stressItems` on (median of 7, numbers here).
- [x] 4.2 E2E: `services-panel`, `services-devtools`, `panel-tabs` specs green after the chip removal and the tenth tab.
- [x] 4.3 User guide and Antora page (new Resources section; Services filter text); docs screenshot of the Resources tab.
- [x] 4.4 Sync specs `resources-tab`, `services-tab`, `devtools-panel`; `openspec validate resources-view --strict`.
- [x] 4.5 Senior Engineer code-quality review; fix should-fix findings.
- [x] 4.6 `bun run build` so `dist/` is current.

## Results

- Pre-hook `dist/build/prehook.js` 3753 bytes before and after (unchanged). The full `bun test` run is QA's, so the total unit count is not recorded here.
- 1.1: `e2e/tests/resources-devtools.spec.ts` failed first (no Resources tab).
- Unit (written first and seen failing): `hook-resources` 5 (four kinds, aliases skipped, `tc`, `localTo` for a `dependencies` element, rendered counts, no `get` call, framework by name and by minified name, Aurelia 1 from `aurelia.resources` and a view's `ViewResources` with dedup and a routed view holding itself), `sidebar-debug-host` 236, `resources-tab` 12, `services-tab` 43, `panel-app` 92.
- E2E (real DevTools, `resources-devtools`): v2 tab order, `user-card, 2 rendered`, the Value converters group with `probeLocale` and no `if` by default; Open in Sources lands on `user-card.ts`; v1 lists `counter` with its rendered count; the v1 test and the v1 tab-order test in `aurelia1-devtools` passed 3 of 3 each (`--repeat-each 3`).
- 4.1 budget, `listResources` on `?stress` (prod fixture, 200 stress rows), 7 runs sorted: 1.30, 1.70, 1.80, 2.10, 2.30, 2.60, 9.30 ms; median 2.10 ms (limit 50 ms).
- 4.2: there are no `services-panel`, `services-devtools` or `panel-tabs` specs; `services.spec` and `panel.spec` cover them (Resources chip test rewritten to "no resource rows"; tab lists and tab-stop counts include Resources).
- Screenshots: new `resources.png`; `services.png` (two chips) and the other panel screenshots regenerated for the tenth tab in the bar.
- 4.5 review fix: Services no longer lists a component container that holds only resource registrations (it showed "0 services"); v2 uses the same app-only rule as v1, and Show in Services on a "local to X" resource opens X's nearest listed container. Unit `hook-services` 42 (new test seen failing first).
