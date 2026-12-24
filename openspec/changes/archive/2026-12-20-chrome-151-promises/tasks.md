# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No new dependency or permission; the manifest change is `minimum_chrome_version` only (user decision); `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-5; outcome in the first commit body.

## 2. Promise forms

- [x] 2.1 `tests/setup.ts` eval and `getResources` mocks answer both forms (D3); the suite stays green before any product change.
- [x] 2.2 Unit first ("Eval answers through the promise", "Missing frame"), then D1 in `sidebar-debug-host.ts` `evalAt`.
- [x] 2.3 D1 in `devtools.ts`: `evalIn` in Promise form, the direct `eval` calls through it; `tests/devtools-panel.spec.ts` updated where it asserts the callback argument.
- [x] 2.4 D2 in `open-resource.ts` and the host's `pageDocuments`; `tests/open-resource.spec.ts`, `tests/editor-open-located.spec.ts`.

## 3. Minimum Chrome 151 and dead gates

- [x] 3.1 `manifest.json` `minimum_chrome_version` "151"; any unit or e2e check of the manifest value updated.
- [x] 3.2 D4 panel part: remove the Chrome 128 gate and its tests (`tests/panel-app.spec.ts:1147-1162`, settings specs).
- [x] 3.3 D4 hook part: drop the `WeakRef` / `FinalizationRegistry` guards; record `build/hook.js` bytes (expected 248,902) in the commit body.

## 4. Sources pane pause read (small extra)

- [x] 4.1 D5: the unit test first; fix only if it fails at HEAD, else record "cause not confirmed" in the commit body and change nothing.

## 5. Docs

- [x] 5.1 Chrome 151 in README, `docs/user-guide.md` Install, Antora `index`, `docs/team/architecture.md` (manifest line), `docs/team/workspaces-interop.md`; drop the "Chrome 123/128 or later" notes in the guide and Antora `profiler`, `settings`.

## 6. QA

- [x] 6.1 QA: unit, lint, build; the full e2e suite on both fixtures (every panel read goes through the new eval path), `sources-pane-devtools` three times on Aurelia 1, `EDGE=1` with the Edge version recorded; no screenshot change expected.
- [x] 6.2 The user's manual check: load `dist/` in Chrome 151 or later; panel, Elements pane and Sources pane read as before; Settings shows the Performance track checkbox enabled. **Closed 2026-12-24.** Not checked by hand; browser tests cover it: performance-track-devtools and the specs of the three surfaces.
