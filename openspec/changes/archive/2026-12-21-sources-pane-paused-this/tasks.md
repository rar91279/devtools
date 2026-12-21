# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` at or under 260,000 (this change: about +64, at most 250,000 in total); `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4 (reading the DevTools front end and the code; no e2e); outcome in the commit bodies of 2.1 and 3.1.

## 2. Part (a): a late read never rolls back a push

- [x] 2.1 Unit first in `tests/sidebar-debug-host.spec.ts` ("Selection read overtaken", "Snapshot read overtaken", "Other component"); they fail at HEAD. Then D1 in `src/sidebar/sidebar-debug-host.ts`.
- [x] 2.2 e2e: keep "shows the panel selection and the values at a pause" as it is (no workaround to remove at HEAD); it is the "Values after resume" check (written, not run).

## 3. Part (b): the paused frame's `this` (Q2, finding 3.65)

- [x] 3.1 Unit first: hook `componentIdOf` (Aurelia 2 `$controller`, Aurelia 1 view-model, Aurelia 1 miss after one id walk, DOM node and plain object give `null`), then the hook entry in `src/hook/install.ts`; measure `build/hook.js` (about 249,775).
- [x] 3.2 Unit first in `tests/sources-app.spec.ts` ("Paused outside a component", "Paused in", "Last selected", the last selection unchanged), then D2 (`selectComponentByKey(key, { paused: true })`, wrapped with the frame's `this`) and D3 (toolbar note, titles, announcement) in `src/sources/sources-app.ts|html`.
- [x] 3.3 e2e "Paused in another component" on both fixtures in `e2e/tests/sources-pane-devtools.spec.ts`: select `user-card`, pause in the root's `increment`, the pane shows the root with "Paused in <root>" and counter 0, after resume the panel still shows `user-card`; the existing tests expect "Paused in <root>" where they pause in the root with the root selected, and "Last selected" in the "locals named window, document and hook" test (written, not run).
- [x] 3.4 Docs: `docs/user-guide.md` Sources panel and Antora `components.adoc` Sources panel: what the pane shows at a pause, the note, the limit (the note stays until the next read when Chrome sends no event on resume, if Verify first 2 says so), Aurelia 1 and 2.

## 4. QA

- [x] 4.1 QA: unit, lint, build; `sources-pane-devtools` on both fixtures, Aurelia 1 three times (the flake must not come back), the panel and Elements pane live-value specs (`inspector-devtools`, `aurelia1-devtools`), `HOOK_MEASURE` not needed for a 64-byte API entry unless install time moves; record the three byte sizes; screenshots in QA's one run (`sources-pane.png` shows the note).
- [x] 4.2 The user's manual check: select a component, set a breakpoint in another component's method and trigger it: the Sources pane shows that component with "Paused in <name>"; pause in a plain function: "Last selected"; resume: the values follow.

## Notes from the developer

- `build/hook.js` built at HEAD `c1a6b011` here is 249,911 (not 249,711); with `componentIdOf` (with the guards for the window, DOM nodes and primitives and the one tree read on a miss) it is 250,061, over the 250,000 this change aimed at, under the 260,000 bar.
- The tree read on a miss runs on both versions (a version check cost more bytes than it saves): at most one per pause read whose `this` is an object that is no component.
- Three more e2e tests (Bindables at a pause, Pane height, Track updates in the Sources pane) selected `user-card` and paused in the root's `increment`, which now shows the root; they pause in a plain function instead (written, not run).
- A component linked inside the pane (selectInPane) also says "Last selected".
