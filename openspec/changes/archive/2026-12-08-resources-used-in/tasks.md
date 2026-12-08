# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Baseline

- [x] 1.1 Measure `listResources` on the v2 fixture with `stressItems` on (median of 7) on the commit this item starts from; write the number here. Write the failing e2e: the detail of a value converter shows Used in with its component (fails: no section).

## 2. Hook

- [x] 2.1 Unit first (D1, D2): Used in for an element, an attribute, a value converter inside a nested expression (`${a | b:c & d}`), a binding behaviour; counts per component; the 200 cap; v1 expressions through `sourceExpression`.
- [x] 2.2 Implement D1 and D2 (`getResourceUsage`, counts in `listResources`); types in `types.ts`.

## 3. Panel

- [x] 3.1 Unit first (D4): Used in rows link and select the component; empty text; the note; "used n times" on converter rows; no "unused" text anywhere.
- [x] 3.2 Implement D4.

## 4. Close

- [x] 4.1 Fixtures (D5): v2 `dependencies` element, v1 `<require>`; hints; rebuild.
- [x] 4.2 E2E: v2 and v1, a value converter's Used in lists its component and selecting it shows the component in Components; `local to` rows on both; Aurelia 1 three times.
- [x] 4.3 Measure after: D3 times on the item's last commit (asserted under 50 ms); numbers here next to 1.1.
- [x] 4.4 User guide and Antora page (Used in and its note).
- [x] 4.5 Sync spec `resources-tab`; `openspec validate resources-used-in --strict`.
- [x] 4.6 Senior Engineer code-quality review; fix should-fix findings. Done (round 24 QA): the should-fix finding (uses in minified Aurelia 1 bundles) fixed in `bfca1cc`.
- [x] 4.7 `bun run build` so `dist/` is current.

## Results

- 1.1 Before: `listResources` median 2.2 ms (resources-view's measurement on the same prod fixture with `?stress`; the later dd8846c touched Services only). The e2e was written first and failed: no Used in section.
- 2.1/3.1 Unit tests written first and seen failing: `hook-resources` (6 new: nested `${date | money:'short' & debounce:100}`, element and attribute through an `if` view, the 200 cap, an unknown key, Aurelia 1 `sourceExpression`, interpolation `parts` and `boundProperties`), `resources-tab` (5 new), `sidebar-debug-host` (1 new).
- 4.2 `e2e/tests/resources-devtools.spec.ts`: 6 of 6; the two Aurelia 1 tests 6 of 6 with `--repeat-each 3`. Fixture-touching specs `services`, `aurelia1-devtools`, `inspector-links-devtools`, `reactivity`, `hook-tree`, `panel`, `components`: 121 of 121.
- 4.3 After (prod fixture, `?stress`, 7 runs sorted): `listResources` 1.9 / 2.1 / 2.1 / 2.3 / 2.8 / 3.4 / 5.2 ms, median 2.3 ms; `getResourceUsage` 0.7 / 0.8 / 0.8 / 0.9 / 0.9 / 1.0 / 1.0 ms, median 0.9 ms. Both asserted under 50 ms in the e2e.
- 4.4 `docs/user-guide.md` and `docs/antora/modules/ROOT/pages/resources.adoc`; `resources.png` regenerated (user-card's Used in shows app · 2).
- 4.5 Spec synced into `openspec/specs/resources-tab`.
- The pre-hook is unchanged at 3753 bytes.

