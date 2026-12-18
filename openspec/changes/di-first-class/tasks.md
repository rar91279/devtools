# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4173, 4180, 4181, 4190, 4191. No dependency, permission, manifest or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. Commit each finished task. Hook budget 850 bytes in total.

## 1. Verify and measure first

- [ ] 1.1 Record `build/hook.js` bytes on HEAD. Check on v2 `service-scope` that, after `services-double-registrations` D4, the declared ScopedCounter row says Root (the risk "Owner differs between the two lists" is settled in design.md).

## 2. Hook

- [ ] 2.1 D1: failing unit tests (metadata cache, static-inject fallback); read the cache in `extractEnhancedDependencies`; bytes in design.md.
- [ ] 2.2 D2: failing unit tests (held singleton, instance provider, alias keys, array of held items, transient not listed nor created, bindable skipped, no `container.get`); `held` on the v1 and v2 snapshots; `HeldService` type; bytes (budget 450).
- [ ] 2.3 D4: failing unit test; `getServiceConsumers(containerId, name)`; bytes (budget 350). If 2.2 went over budget, stop and ask the user.

## 3. Panel and panes

- [ ] 3.1 D3: move Dependency injection after Properties; Internals subtitle; one "Injected services" list (declared and held merged by key) with Services and owner links; "Injects no services."; unit tests; update the section-order and indent e2e.
- [ ] 3.2 Services "Used by" section with unit tests.
- [ ] 3.3 e2e: `second-note`, `second-app` and `counter` (v2), `counter` (v1), Services Used by.

## 4. Docs

- [ ] 4.1 User guide and Antora inspector and services pages, refreshed shots; backlog row closed.
