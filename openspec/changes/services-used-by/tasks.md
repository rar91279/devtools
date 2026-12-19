# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright (QA does, once). No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; fixture `bun.lock` files never contain mvn.betterbits.de URLs; no git worktrees. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1 and 2; fixture feature added and both fixtures rebuilt if needed. Outcome in Results.

## 2. Framework-only containers

- [ ] 2.1 Unit first ("Framework-only feature container", "Per-component providers stay out", the Aurelia 1 case), then D1 in `src/hook/services.ts`.
- [ ] 2.2 `bun run build`: `build/hook.js` bytes in Results.
- [ ] 2.3 E2E "Feature container in Chrome" on both fixtures (written, not run).

## 3. Used by

- [ ] 3.1 Unit first (the di-introspection scenarios), then D2 in the hook, `types.ts` and the debug host.
- [ ] 3.2 `bun run build`: `build/hook.js` bytes in Results; D4 stop line checked.
- [ ] 3.3 Unit first (the services-tab scenarios), then D3 in `services-tab.ts|html`.
- [ ] 3.4 E2E "Used by in Chrome" on both fixtures (written, not run).

## 4. Docs and check

- [ ] 4.1 `docs/user-guide.md` (Services: containers, Used by), Antora `services.adoc`; backlog: "Services review" row 2 and "DI as a first-level citizen" row 2 marked built, tab review 3.29 closed.
- [ ] 4.2 `bun run lint`, `bun x openspec validate services-used-by --strict`, `bun run build`.
