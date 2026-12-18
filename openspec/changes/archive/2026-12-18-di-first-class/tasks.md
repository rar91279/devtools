# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4173, 4180, 4181, 4190, 4191. No dependency, permission, manifest or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. Commit each finished task. Hook budget 850 bytes in total.

## 1. Verify and measure first

- [x] 1.1 Record `build/hook.js` bytes on HEAD. Check on v2 `service-scope` that, after `services-double-registrations` D4, the declared ScopedCounter row says Root (the risk "Owner differs between the two lists" is settled in design.md). Done: 248,308 bytes on `611e823d`; `e2e/tests/services.spec.ts` "the inspector answers ScopedCounter of service-scope from Root" passes.

## 2. Hook

- [x] 2.1 D1: failing unit tests (metadata cache, static-inject fallback); read the cache in `extractEnhancedDependencies`; bytes in design.md.
- [x] 2.2 D2: failing unit tests (held singleton, instance provider, alias keys, array of held items, transient not listed nor created, bindable skipped, no `container.get`); `held` on the v1 and v2 snapshots; `HeldService` type; bytes (budget 450). Done: D1 and D2 together +789 bytes (budget 510), see D5.
- [x] 2.3 Not built: D4 "Used by" moved to `docs/team/backlog.md` ("DI as a first-level citizen" row 2, ASK USER) with its two delta requirements, at archive (round 66).

## 3. Panel and panes

- [x] 3.1 D3: move Dependency injection after Properties; Internals subtitle; one "Injected services" list (declared and held merged by key) with Services and owner links; "Injects no services."; unit tests; update the section-order and indent e2e.
- [x] 3.2 Not built: moved to the backlog with 2.3.
- [x] 3.3 e2e: `second-note`, `second-app` and `counter` on both fixtures (`two-apps-devtools.spec.ts`); Services Used by waits with 2.3.

## 4. Docs

- [x] 4.1 User guide and Antora inspector and services pages, refreshed shots; backlog row closed. Done in `ae92af24` (Used by moved to the backlog with 2.3).
