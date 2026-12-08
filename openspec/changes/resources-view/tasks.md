# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Baseline

- [ ] 1.1 Write the failing e2e first: the panel on the v2 fixture has a Resources tab after Services whose Custom elements group lists `user-card` (fails: no tab). Record the unit count and pre-hook size here.

## 2. Hook

- [ ] 2.1 Unit first (D1): `listResources` on a fake v2 container tree returns the four kinds with names, aliases, `tc` marks, `localTo` for a `dependencies` element and rendered counts; a spy proves `get` is never called; framework resources are marked.
- [ ] 2.2 Implement D1 in `src/hook/resources.ts`; types in `types.ts`; expose in `install.ts`.
- [ ] 2.3 Unit first (D2): Aurelia 1 from `aurelia.resources` and a local `ViewResources`; dedup by resource object.
- [ ] 2.4 Implement D2.

## 3. Panel

- [ ] 3.1 Unit first (D4, D6): tab registered after Services; groups with counts; Framework toggle hides framework rows and persists; filter; detail fields; Open in Sources calls `getResourceSource`; dirty on tree-changed while hidden and one read on activation.
- [ ] 3.2 Implement D4 and D6 (`resources-tab.ts|html|css`, `PANEL_TABS`, `src/panel/main.ts`).
- [ ] 3.3 Unit first (D5): Services has no Resources chip; an old pref `{ app, framework, resource }` loads; the empty text reads "Turn on App or Framework."
- [ ] 3.4 Implement D5.

## 4. Close

- [ ] 4.1 E2E: v2 fixture: `user-card` with its rendered count, a value converter group, Open in Sources opens the class; v1 fixture: its elements and a `<require>` local resource if the fixture has one, three times; `listResources` under 50 ms with `stressItems` on (median of 7, numbers here).
- [ ] 4.2 E2E: `services-panel`, `services-devtools`, `panel-tabs` specs green after the chip removal and the tenth tab.
- [ ] 4.3 User guide and Antora page (new Resources section; Services filter text); docs screenshot of the Resources tab.
- [ ] 4.4 Sync specs `resources-tab`, `services-tab`, `devtools-panel`; `openspec validate resources-view --strict`.
- [ ] 4.5 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.6 `bun run build` so `dist/` is current.
