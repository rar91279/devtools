# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes).

## 1. Hook

- [ ] 1.1 Failing unit tests "Aurelia 2 nested match", "Rest" (v2 closed parent) and "Child redirect and error" against a v2 router stub with a `routeTree` whose `reports` node has a child config context.
- [ ] 1.2 `testV2` descent (D1, D2); `types.ts` comment (D3); the existing router unit suites pass unchanged.
- [ ] 1.3 Panel unit check: `describeTest` renders a v2 nested result as it renders a v1 one; fix a v2-only branch if the test shows one.

## 2. Fixture

- [ ] 2.1 `grep` the e2e suite and the docs screenshot spec for routes, rows or component counts on `/reports`; note what moves.
- [ ] 2.2 v2 `report-page` child routes, new `report-quarter`, the hint line (D4); rebuild the v2 fixture (`dist` and `dist-prod`); adjust the tests 2.1 found.

## 3. E2E

- [ ] 3.1 "Open parent" and "Closed parent" on the v2 fixture.
- [ ] 3.2 The Aurelia 1 Router specs, three times (shared panel code).

## 4. Docs and close

- [ ] 4.1 Guide Router "Check match" (both versions descend), Antora `router.adoc`; retake the Router screenshots the fixture moved.
- [ ] 4.2 `openspec validate route-check-child-contexts --strict`.
- [ ] 4.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.4 `bun run build` so `dist/` is current.
