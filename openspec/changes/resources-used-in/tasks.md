# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Baseline

- [ ] 1.1 Measure `listResources` on the v2 fixture with `stressItems` on (median of 7) on the commit this item starts from; write the number here. Write the failing e2e: the detail of a value converter shows Used in with its component (fails: no section).

## 2. Hook

- [ ] 2.1 Unit first (D1, D2): Used in for an element, an attribute, a value converter inside a nested expression (`${a | b:c & d}`), a binding behaviour; counts per component; the 200 cap; v1 expressions through `sourceExpression`.
- [ ] 2.2 Implement D1 and D2 (`getResourceUsage`, counts in `listResources`); types in `types.ts`.

## 3. Panel

- [ ] 3.1 Unit first (D4): Used in rows link and select the component; empty text; the note; "used n times" on converter rows; no "unused" text anywhere.
- [ ] 3.2 Implement D4.

## 4. Close

- [ ] 4.1 Fixtures (D5): v2 `dependencies` element, v1 `<require>`; hints; rebuild.
- [ ] 4.2 E2E: v2 and v1, a value converter's Used in lists its component and selecting it shows the component in Components; `local to` rows on both; Aurelia 1 three times.
- [ ] 4.3 Measure after: D3 times on the item's last commit (asserted under 50 ms); numbers here next to 1.1.
- [ ] 4.4 User guide and Antora page (Used in and its note).
- [ ] 4.5 Sync spec `resources-tab`; `openspec validate resources-used-in --strict`.
- [ ] 4.6 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.7 `bun run build` so `dist/` is current.
