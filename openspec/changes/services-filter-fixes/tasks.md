# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure

- [x] 1.1 Design D1 (a) and (b) on the v2 fixture; record in design Results.
- [x] 1.2 Design D1 (c) on both fixtures; record, and keep D4 or take its fallback.

## 2. Resource target (E)

- [ ] 2.1 Failing unit tests "Pinned resource" and "Resource rows not hidden" (`tests/services-tab.spec.ts`) and a resources tab test that Show in Services passes the registration name.
- [ ] 2.2 Design D2 and D3; 2.1 passes; the inspector's Show in Services tests stay green.
- [ ] 2.3 E2e "Show in Services from a local resource" in `resources-devtools.spec.ts` asserts the selected registration.

## 3. Filter-following counts and the empty message (I)

- [ ] 3.1 Failing unit tests "Counts follow the text filter" and "Message position"; move the `ownCount` fakes in `tests/services-tab.spec.ts`, `tests/hook-services.spec.ts`, `tests/sidebar-debug-host.spec.ts` to `ownNames`.
- [ ] 3.2 Design D4 (hook, `types.ts`, `countFor`, drop the shortcut comment) and D5; 3.1 passes.
- [ ] 3.3 E2e "Counts follow the text filter in Chrome" in `services.spec.ts` on both fixtures; check the layout at 200 px.

## 4. Docs and check

- [ ] 4.1 User guide and Antora Services and Resources pages: Show in Services from Resources selects the resource with the note line; tree counts follow the text filter.
- [ ] 4.2 Design Results; manual checklist lines in `docs/team/backlog.md` round 55; `bun x openspec validate services-filter-fixes --strict`.
