# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook is not touched. Builds first in round 51. Commit each finished task.

## 1. Services State list (item 5)

- [x] 1.1 Failing e2e `e2e/tests/services-edit-devtools.spec.ts` on the v1 fixture, then v2 (design D2: edit then edit next, More actions after 2.5 s, field open over a poll); record in Results that it fails on v1 today and whether it fails on v2.
- [x] 1.2 Failing rendered unit tests in `tests/services-tab.spec.ts` (delta scenarios "Poll keeps the rows", "Names change"; an open field and an open More actions menu survive `poll()`, `editState` and a tree refresh).
- [x] 1.3 Design D1 in `services-tab.ts` (grep every `stateProperties =` assignment; reuse `applyPushedValue` / `applyExpandedValue`); 1.1 and 1.2 pass; existing Services specs stay green.

## 2. Timeline Elements on Aurelia 1 (item 7)

- [ ] 2.1 Measurement on the v1 fixture (design D3): hook `getTimelineTarget` for the row id, the panel's row id, the `navigate` result and frame; record the failing step in Results.
- [ ] 2.2 Failing tests: e2e "Aurelia 1 click target revealed" next to the v2 test in `timeline-store-links-devtools.spec.ts`; unit "Aurelia 1 row target kept" in `tests/hook-timeline.spec.ts` (or the layer the measurement names); unit "Element gone" shows the visible text in `tests/timeline-tab.spec.ts`.
- [ ] 2.3 Fix the failing step in shared code; design D4 visible note; 2.2 passes; the v2 reveal test stays green.

## 3. Check

- [ ] 3.1 Fill design Results; manual checklist lines for the user (branded Chrome, v1: edit two Services values in a row, More actions in Services, Timeline Elements on a click row); `openspec validate v1-services-timeline-fixes --strict`.
