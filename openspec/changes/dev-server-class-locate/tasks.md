# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191; the dev server for this change runs on 4193 and is stopped by whoever started it. Never edit `e2e/fixtures/aurelia-app/package.json`. Never assert DOM elements with `toBe`/`toEqual`. Never open a real editor: the opener is a recording stub. No new dependency, permission or manifest change; pre-hook untouched. Commit each finished task.

## 1. Bug 1: reproduce

- [x] 1.1 E2E spec on the v2 fixture served by `vite --port 4193 --strictPort` (design D1): Open in editor for `user-card` and `app` with the recording opener, then again after a reload. Run it on today's code and record in design Results whether it fails and with which message.
- [x] 1.2 Measure the four steps of D1 (hook text, `getResources` URLs and types, `text()` against `fetch`, `byName` over the inline maps) and record each answer in Results; name the failing step. If 1.1 passed, repeat after an HMR update in a copy under `C:/tmp/qa48-devfixture`.

## 2. Bug 1: fix

- [x] 2.1 Failing unit test with the shapes measured in 1.2 (`tests/source-locator*.spec.ts` or `tests/sidebar-debug-host*.spec.ts`).
- [x] 2.2 Fix the failing step in shared code (D2); 2.1 and 1.1 pass; the existing Open in editor unit tests and the built-fixture e2e (`open-in-editor-devtools`, v1 first) stay green. If nothing failed in 1.1 and 1.2, skip 2.1 and 2.2, keep the e2e, and add the exact steps to the user's manual checklist (Risks).

## 3. Bug 2: pane height

- [x] 3.1 Failing unit tests: the devtools-page handler clamps to `min(200px, 100vh)` for a small report, passes a large one as `min(<n>px, 100vh)`, ignores another tab id and calls `setHeight` once for repeated or sub-4 px reports; the pane-side reporter posts at most once per frame.
- [x] 3.2 Implement D3 (reporter in the shared shell, handler for both panes in `src/devtools/devtools.ts`); 3.1 passes.
- [x] 3.3 E2E in real headless DevTools: the Elements pane iframe height with `user-card` expanded and the Sources pane iframe height at a pause, both fixtures (v1 first); "Bindables readable at a pause" stays green.

## 4. Docs and check

- [x] 4.1 Guide and Antora: Open in editor works on a dev server (no build needed); the Aurelia panes grow with their content. Docs screenshots for the Sources pane if its page shows the pane.
- [x] 4.2 Fill design Results; sync the delta specs into `openspec/specs`; `openspec validate dev-server-class-locate --strict`.
- [x] 4.3 Manual checklist lines for QA: Open in editor for a component class on the user's own Vite dev server; both panes grow with their content in branded Chrome.
