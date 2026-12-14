# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`, never ports 4180/4181/5173. Never open the user's IDE or any real editor: stub `fetch` to `localhost:6334x` and the inspected-tab opener; never `curl /api/file` or launch a `jetbrains://` link on the user's machine. Never assert DOM elements with `toBe`/`toEqual`. Pre-hook at most 3840 bytes; `manifest.json` and `package.json` unchanged; no new dependency, no new permission. Never a git worktree. Commit each finished task.

## 1. Research and the link

- [x] 1.1 Offline only: settle the line/column base and the `<tool>` host of the navigate link (`javap -c -p` on `NavigatorWithinProject*`, `ProtocolNavigationCommandProcessor` and the WebStorm implementation in `intellij.webstorm.jar` under `%LOCALAPPDATA%/Programs/WebStorm/lib`, JetBrains docs). Record the classes and instructions read in design Results.
- [x] 1.2 Failing unit tests in `tests/editor-link.spec.ts` for `jetbrainsNavigateUrl()`: encoded project name and relative path, `:line:column` in the base from 1.1, product name to tool host, a path with spaces and `#`.
- [x] 1.3 Implement `jetbrainsNavigateUrl()`; 1.2 passes.

## 2. Outcome and fallback

- [x] 2.1 Failing unit tests: `openEditorUrl` returns `no-file-service` for about 200 + file 404 and 403 (`tests/editor-link.spec.ts`); `openEditorAt` hands the link to the stubbed opener for a file inside the root, and gives the outside-root and opener-failed messages (`tests/editor-open.spec.ts`, scenarios of the delta spec); no text contains "could not find"; `window.open` is never called.
- [x] 2.2 D1 in `editor-link.ts` and `types.ts` (`missing` → `no-file-service`, every user of the kind re-grepped), D2 in `editor-open.ts`; 2.1 passes; the old "Missing file is named" tests are replaced.
- [x] 2.3 D3: failing hint test, then `JETBRAINS_HINT`.

## 3. Check and docs

- [x] 3.1 E2E in `open-in-editor-devtools.spec.ts`: the stub IDE answers `/api/about` 200 and `/api/file` 404, the inspected-tab opener is the round 44 recording stub; Aurelia 1 fixture first, then v2; 3 runs.
- [x] 3.2 Guide "Open in editor" and the Antora editor page (the plugin, the link fallback, the project folder name, the Chrome prompt, two running IDEs); `docs/team/architecture.md` (the fallback through the existing inspected-tab opener, no new permission).
- [x] 3.3 Fill design Results; sync the delta spec into `openspec/specs/component-source-navigation/spec.md`; `openspec validate jetbrains-open-fix --strict`.
- [x] 3.4 Backlog: #101 and Waiting 1 say what this change settled; add to the round 45 manual checklist for the user: (a) without the plugin, Open in editor on `counter` in WebStorm 2026.3 opens `counter.ts` at the right line after Chrome's "Open JetBrains?" prompt and the message names the plugin; (b) with "IDE Remote Control" installed it opens directly with "Opened …"; (c) with "Allow unsigned requests" off, the refusal message names the setting (Waiting 1). Say in the QA report that these were verified only with stubs.
- [x] 3.5 Review: the DevTools link handler (`src/devtools/link-handler.ts`) takes the `jetbrains://` fallback on `no-file-service` and falls back to Sources only when the opener fails (`tests/link-handler.spec.ts`, `devtools-link-handling` delta spec, guide and Antora link-handling bullets).
