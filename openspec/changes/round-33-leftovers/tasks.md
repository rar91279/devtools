# Tasks

TDD: write the failing test or the reproduction first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). No hook code: no recording-cost measurement.

## 1. Store announcement (a)

- [ ] 1.1 Failing unit test: the panel is shown with Components selected and the Store tab mounted; the live region gets no "N actions". A second test: with Store selected a refresh announces "2 actions" as before, and a store switch announces its count.
- [ ] 1.2 `onTabActive` on the Store tab from `syncTabActivity`; `refresh` announces only while active (D1).
- [ ] 1.3 e2e: on the v2 fixture, visit Store, switch to Components, turn Track updates off with Alt+U, hide and show the panel; the live region still holds "Track updates off" (the round 33 flake path, now asserted). Aurelia 1 Store e2e once.

## 2. Expand after a refresh (b)

- [ ] 2.1 Failing unit test: a fake host answers `null` for the old debug id after a refresh swapped the row's id; the click opens the row through the new id. A second test: no row at the path, the live region says "Couldn't open <name>: it changed while loading. Click again."
- [ ] 2.2 Fix in `toggleExpand` (D2).
- [ ] 2.3 e2e: the leak spec's expand step goes back to one click (the round 33 click-until-open loop goes) under `LEAK_THROTTLE=4`, 20/20 on v2; once on v1.

## 3. Close

- [ ] 3.1 Guide: no visible word changes for (a); (b) adds the sentence to the inspector part ("If a value changes while it opens, the panel says so; click again."), and the Antora components page.
- [ ] 3.2 `openspec validate round-33-leftovers --strict`.
- [ ] 3.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 3.4 `bun run build` so `dist/` is current.
