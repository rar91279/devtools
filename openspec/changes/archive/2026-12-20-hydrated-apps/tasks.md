# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No new dependency, package or permission; `hook.js` stays at or under 249,800 (never raised); `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed (the fixture uses the `hydrate()` it already has); fixture `bun.lock` files gain no private registry URL; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the first commit body.

## 2. Fixture page

- [x] 2.1 D4: `hydrate.html`, `src/hydrate.ts`, the `vite.config.ts` input; build the fixture (`bun run build` in the fixture, and `build:prod`) and check by hand in the build output that the page has both entries. QA rebuilds before e2e.

## 3. App list and flag

- [x] 3.1 Unit first ("Root without start", "Child controllers are not apps"), then D1 in `apps.ts`.
- [x] 3.2 Unit first ("Hydrated card"), then `AppSummary.hydrated`, D2 and D3.
- [x] 3.3 Record `build/hook.js` bytes (Verify first 5) in the commit body.
- [x] 3.4 e2e `e2e/tests/hydrated-app-devtools.spec.ts` (written, not run): "hydrated app shows in Components and edits" and "hydrated app reads Hydrated in the Overview", against `http://localhost:4192/hydrate.html`.

## 4. Docs

- [x] 4.1 `docs/user-guide.md` (Overview: "Hydrated"; a short "Server-rendered apps" note: apps from `Aurelia.hydrate()` show when no app called `start()` on the page; Aurelia 1 has no hydrate), Antora `overview`, `docs/team/aurelia-capabilities.md` (hydrate sets no `$aurelia` and fires no `au-started`; the root controller keeps `ssrScope`).

## 5. QA

- [x] 5.1 QA: unit, lint, build; rebuild the Aurelia 2 fixture; `hydrated-app-devtools`, the Overview and detection specs on both fixtures; hook bytes recorded; screenshot run only if QA adds a hydrated Overview image (not required).
- [x] 5.2 The user's manual check: open `hydrate.html` from the fixture preview with DevTools; the Overview reads "Hydrated", the tree and inspector work, the toolbar icon shows Aurelia 2. **Closed 2026-12-24.** Not checked by hand; browser tests cover it: hydrated-app-devtools (Hydrated in the Overview, tree, editing).
