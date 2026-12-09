# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes).

## 1. Header height (a)

- [x] 1.1 Failing e2e "Title line height" (D1) in real DevTools, panel and Elements pane, both fixtures; record the measured heights on HEAD here. HEAD: title 20px (the 20px icon button), 17.19px without it (the monospace name and the sans kind sit on one baseline 1px apart), so the check compares with the title line without the button, not with the name box.
- [x] 1.2 Fix in `inspector-header.css` only; the e2e passes; check the focus ring by keyboard focus in the same test (the outline box is not clipped by the header).

## 2. Computed names (b)

- [x] 2.1 Failing e2e "Setter name aligned" (D2) on both fixtures; record the offset on HEAD here. HEAD: `contact` 16px right of `initials` (12px disclosure + 4px gap).
- [x] 2.2 Fix in `inspector-internals.css` and one spacer in `inspector-view.html` (see D2); the e2e and the round 27 "Children one step in" e2e pass on both fixtures.

## 3. Elements-pane Star (c)

- [x] 3.1 E2E "Star in the pane, find in the panel" (D3) on both fixtures; a defect it shows is fixed with a failing unit test first. Passed on first run on both fixtures; no defect.

## 4. Aurelia 1 Parent.of (d)

- [x] 4.1 `grep` the e2e suite for `service-scope` dependency rows or counts; note what moves. Moves: `aurelia1-devtools.spec.ts` "service-scope EventAggregator is answered by its own container" (fourth row). The v2 `service-scope` and the v1 Definition "Dependencies: 1" (view resources) do not move.
- [x] 4.2 Add `Parent.of(EventAggregator)` to the v1 fixture's `service-scope` `inject` (D4); rebuild the v1 fixture; adjust the tests 4.1 found.
- [x] 4.3 E2E "Parent.of row"; a defect it shows is fixed with a failing unit test first; three times. No defect: the row reads `EventAggregator`, "from Root · singleton" and "from the parent container", like the `NewInstance.of` row reads its class and resolver line. 3 of 3 green.

## 5. Close

- [x] 5.1 Retake only the docs screenshots that show the inspector header or Computed (`aurelia1-components.png`, `elements-pane.png` and any other the e2e docs suite changes); revert noise. Retaken: `components.png`, `components-dark.png`, `computed.png`, `declared-in.png`, `aurelia1-components.png`, `elements-pane.png`; `settings.png` came out unchanged. Specs synced into `openspec/specs/component-inspector` and `elements-sidebar`; the user guide text needs no change.
- [x] 5.2 `openspec validate round-28-leftovers --strict`.
- [x] 5.3 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.4 `bun run build` so `dist/` is current.
