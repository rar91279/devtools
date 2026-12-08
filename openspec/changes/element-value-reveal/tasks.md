# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Hook

- [ ] 1.1 Unit first (D1): `highlightValue` with an element's `debugId` draws one box with the `tag#id` label and returns true; a text node, a detached element, an unknown id and null clear the overlay and return false; `getValueNode` returns the connected node or null.
- [ ] 1.2 Implement D1; add the hook API members to `types.ts`.

## 2. Panel

- [ ] 2.1 Unit first (D2): hovering a node row calls `highlightValue` once with its `debugId` and leaving calls it with null; with Hover highlight off nothing is called; the row menu shows Reveal in Elements only on node rows and calls `revealValue`.
- [ ] 2.2 Implement D2 in `sidebar-debug-host.ts` and `property-list.ts|html`.

## 3. Fixtures and e2e

- [ ] 3.1 Add an element property to one v2 and one v1 fixture component (a `ref` if none exists; rebuild the fixtures).
- [ ] 3.2 E2E: hovering the row shows the overlay box over the element; Reveal in Elements makes `$0` that element (real DevTools); Aurelia 1 the same, three times.

## 4. Close

- [ ] 4.1 User guide and Antora page: the hover and Reveal in Elements on element values.
- [ ] 4.2 E2E: `inspector-devtools`, `overlay`, `property-watch` specs green.
- [ ] 4.3 Sync specs `component-inspector`, `component-overlay`; `openspec validate element-value-reveal --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
