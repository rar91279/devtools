# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews the row and its tooltip before the commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome in the commit body.

## 2. Build

- [x] 2.1 Units first in `tests/inspector-view.spec.ts`: alias pair shows `IHttpClient` with "a.k.a. HttpClient" in the title; field-name match picks `ISettings` for field `settings` over `IAppConfig`; one key shows no "a.k.a."; Show in Services sends the shown name. Then D1-D4 in `mergeInjected` / `describeInjected`.
- [x] 2.2 e2e (written, not run): on the v2 fixture select `di-modes`; its `settings` row reads `ISettings` only, its title contains "a.k.a. IAppConfig", and Show in Services selects `ISettings` (`e2e/tests/services.spec.ts`).
- [x] 2.3 Docs: one sentence in `docs/user-guide.md` and `components.adoc` (Dependency injection): a service known by several keys shows one name; the others are in the row's tooltip as "a.k.a.".

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the new e2e on the v2 fixture; Elements pane and Sources pane spot check; manual check: hover an alias row in real Chrome.
