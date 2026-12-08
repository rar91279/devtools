# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [ ] 1.1 Write the M1-M4 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.
- [ ] 1.2 List the e2e specs that find a Timeline row by text that may be off-screen with more than 300 rows (`timeline`, `timeline-navigation-devtools`, `timeline-store-links-devtools`, `reload-and-record-devtools`, others found by grep); note how each will reach it (filter or scroll).

## 2. Window

- [ ] 2.1 Unit first (D1): with 5000 items and a 400 px list at most `ceil(400 / row) + 40` rows are rendered; 300 items render all and no spacer; scrolling moves the window; the spacer height equals the visible count times the row height.
- [ ] 2.2 Decide D2 (shared helper or copy); implement D1.
- [ ] 2.3 Unit first (D3): arrow keys past the window edge scroll and select; Home and "Show N new" reach the newest row; selection from another tab scrolls to a far row; the selected row stays selected across appends; the tab stop outside the window is forwarded.
- [ ] 2.4 Unit first (D4): `aria-posinset` and `aria-setsize` right after scrolling and filtering.
- [ ] 2.5 Unit first (D5): a row size change updates `rowHeight` in both lists; `.timeline-row` height is `var(--row)`. Implement; remove the tree view's `shortcut:` comment.

## 3. Docs

- [ ] 3.1 User guide (Timeline) and Antora page: "Only the rows in view are on the page, so DevTools' own Find (Ctrl+F) finds only those; use Filter to find any row."

## 4. Close

- [ ] 4.1 Measure after: M1-M4 on the item's last commit; numbers here next to 1.1.
- [ ] 4.2 E2E: the specs of 1.2 green; a new case fills 3000 rows and asserts fewer than 100 `.timeline-row` elements; docs screenshots unchanged beyond noise; full unit suite.
- [ ] 4.3 Sync specs `timeline-tab-ui`, `component-tree-ui`; `openspec validate timeline-virtual-list --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
