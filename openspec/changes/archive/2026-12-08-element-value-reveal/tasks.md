# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## Results

- Pre-hook `dist/build/prehook.js`: 3753 bytes before and after (byte-identical source; no pre-hook change).
- Unit count: not recorded; the full `bun test` run is QA's this round (user, 2026-12-08). Files run: `hook-overlay.spec` 48 pass, `property-list.spec` and `sidebar-debug-host.spec` 338 pass, `inspector-view`, `inspector-reactivity`, `hook-debug-values` and `hook-build` 153 pass.
- Fixtures: `plain-note` keeps its span in `ref="noteEl"` on both fixtures (rebuilt: v2 dist and dist-prod, v1 dist).
- E2E: new `element-value-reveal-devtools` 2/2, Aurelia 1 three times 3/3; `inspector-devtools`, `overlay`, `property-watch`, `property-watch-devtools`, `panel-highlight` and `aurelia1-devtools` 93/93.
- As built: the Hover highlight preference is read from storage on `mouseenter` of a node row (the same key the shell writes), so no bindable is threaded through every `property-list`. Reveal in Elements shows on rows with `type === 'node'` and a `debugId` (Store rows have none). The overlay host carries `data-element` for an element box and `data-component` for a component box. A list that detaches while its row is hovered clears the box.
- No screenshot change: no documented screenshot shows an element-valued row.

## 1. Hook

- [x] 1.1 Unit first (D1): `highlightValue` with an element's `debugId` draws one box with the `tag#id` label and returns true; a text node, a detached element, an unknown id and null clear the overlay and return false; `getValueNode` returns the connected node or null.
- [x] 1.2 Implement D1; add the hook API members to `types.ts`.

## 2. Panel

- [x] 2.1 Unit first (D2): hovering a node row calls `highlightValue` once with its `debugId` and leaving calls it with null; with Hover highlight off nothing is called; the row menu shows Reveal in Elements only on node rows and calls `revealValue`.
- [x] 2.2 Implement D2 in `sidebar-debug-host.ts` and `property-list.ts|html`.

## 3. Fixtures and e2e

- [x] 3.1 Add an element property to one v2 and one v1 fixture component (a `ref` if none exists; rebuild the fixtures).
- [x] 3.2 E2E: hovering the row shows the overlay box over the element; Reveal in Elements makes `$0` that element (real DevTools); Aurelia 1 the same, three times.

## 4. Close

- [x] 4.1 User guide and Antora page: the hover and Reveal in Elements on element values.
- [x] 4.2 E2E: `inspector-devtools`, `overlay`, `property-watch` specs green.
- [x] 4.3 Sync specs `component-inspector`, `component-overlay`; `openspec validate element-value-reveal --strict`.
- [x] 4.4 Senior Engineer code-quality review; fix should-fix findings. Done (round 24 QA): approved; the two should-fix findings (hover through the highlight service, Reveal clears the box) fixed in `40f114d`.
- [x] 4.5 `bun run build` so `dist/` is current.
