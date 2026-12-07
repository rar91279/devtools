# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. Before starting, check where `recordV1Navigation` and `patchHistory` live after round 20 (planned: unchanged in `timeline.ts`). E2E headless, never `HEADED`, never ports 4180/4181; rebuild the v1 fixture after changing it. Record the unit test count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical.

## 1. Snapshot fix

- [x] 1.1 Unit (`tests/hook-router.spec.ts`): the clone-config case keeps `users/:id` active with child rows and without `childRoute` in params (fails today); `['', 'home']` siblings: only the matching one active.
- [x] 1.2 Implement D1.

## 2. Route test

- [x] 2.1 Unit: nested v1 match returns `child`; parent and child `navigate` never called; `rest` for a closed route and for an open route without child router; `child.route: null` when the child recognizers miss; child redirect `child.redirectTo`.
- [x] 2.2 Unit: v2 `users/2/posts` returns `rest: 'posts'` (update the case at line ~914).
- [x] 2.3 Implement D2-D4.

## 3. Router tab

- [x] 3.1 Unit (`tests/router-tab.spec.ts`): the four result lines and the child redirect line; Check match selects the nested `:quarter` row.
- [x] 3.2 Implement D5.

## 4. Performance track

- [x] 4.1 Unit (`tests/hook-timeline.spec.ts`, "performance track: Aurelia 1"): one span per processing/success pair; cancel and error; no Messages measure for any `router:navigation:*` channel including `complete` and `child:complete`; no Router measure for `pushState`; `counter:changed` still on Messages; track off emits nothing. Replace the pushState mark case.
- [x] 4.2 Rewrite `tests/hook-instance-registry.spec.ts` (the v1 patch-after-composed case) to publish v1 router events.
- [x] 4.3 Implement D6.

## 5. Fixture, e2e, docs

- [x] 5.1 v1 fixture: D7; rebuild; `aurelia1-hook.spec.ts` top-level route list unchanged.
- [x] 5.2 E2E (`aurelia1-devtools.spec.ts`): `/reports/q1` active rows; Check match from `/reports/q1` and from `/about`; Performance measures (duration > 0, no `router:navigation:` Messages); the reload test stays green.
- [x] 5.3 User guide (Check match paragraph, the removed v1 bullet, the Performance note) and the roadmap parity row "Check match".

## 6. Check

- [x] 6.1 Sync main specs; `openspec validate aurelia1-router-details --strict`.
- [x] 6.2 `bun test`, `bun run lint`, `bun run build`; pre-hook byte-identical.
- [x] 6.3 Full Playwright suite once, Aurelia 1 specs three times, docs screenshots unchanged beyond noise.
- [x] 6.4 Senior Engineer review (reviewed and approved in the round 21 workflow, 2026-12-07).
