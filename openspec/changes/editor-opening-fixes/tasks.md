# Tasks

TDD: the failing test first in each group, failing today for the reason the user saw. Re-grep every line reference before editing. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. Never start a real editor or the user's IDE in a test: stub the custom-scheme opener. Pre-hook at most 3840 bytes; `manifest.json` and `package.json` unchanged; no new permission, dependency or `chrome.debugger`; no lockfile with `private-registry.example`. Never a git worktree. Commit each finished task.

## 1. Reproduce

- [ ] 1.1 Bugs 7 and 8: failing unit tests in `tests/settings-page.spec.ts` (`createFixture`, real template): with `editor` bound to `{ preset: 'zed' }` the Editor select's `value` is `zed` and its selected option text is "Zed"; the same for `vscode`; the JetBrains port select shows a stored port other than 63342. Record in design Results which of H7/H8c they show.
- [ ] 1.2 H8b: failing unit test with two shells sharing `localStorage` (panel saves Zed, the pane changes only the root without a `storage` event): the stored preset stays `zed`. If it passes today, record "H8b not reproduced" and skip D1's merge.
- [ ] 1.3 Bug 6: failing unit tests (`tests/editor-open.spec.ts`, `tests/sidebar-debug-host.spec.ts`): two Open in editor runs with the Zed preset call the debug host's inspected-tab opener twice and `window.open` never (spy on `window.open`). Then in real headless DevTools (`open-in-editor-devtools`) with the opener observed, count browser-context pages after two opens; record H6/H6b in Results.

## 2. Settings shows the stored editor (bugs 7, 8)

- [ ] 2.1 D1 in `settings-page.html` (option selection from the stored value, and the port select if 1.1 showed it); 1.1 passes; the existing settings and editor-opener tests still pass.
- [ ] 2.2 If 1.2 failed: D1 merge in the shell's `applySetting('editor')`; 1.2 passes.
- [ ] 2.3 E2E in `open-in-editor-devtools` (or `tree-settings-devtools`): pick "Zed" through the select's real `change` event, reopen DevTools, open Settings in the panel and the Elements pane: both show "Zed". Run it 3 times.

## 3. Custom-scheme editors open through the inspected tab (bug 6)

- [ ] 3.1 D2: `SidebarDebugHost.openExternal` with `chrome.tabs.update(inspectedTabId, { url })`, passed through `openInEditor`/`openFileInEditor` → `openLocated`/`openEditorAt` → `openEditorUrl`; drop the `window.open` default; 1.3 unit tests pass; `tests/link-handler.spec.ts` still passes.
- [ ] 3.2 E2E "Two opens in real DevTools" with the stub replacing the panel's opener (never a real editor); 3 runs pass.

## 4. Docs and close

- [ ] 4.1 `docs/user-guide.md` and the Antora Open in editor/Settings pages: say VS Code and Zed links open without a new tab if the text says otherwise; keep openspec, guide and Antora in sync.
- [ ] 4.2 Fill design Results; sync the delta specs into `openspec/specs/devtools-settings` and `component-source-navigation`; `openspec validate editor-opening-fixes --strict`.
- [ ] 4.3 Add bugs 6, 7, 8 to the round 44 manual checklist for the user (branded Chrome: Zed twice in a row opens no tab; Settings shows Zed after reopening DevTools; VS Code the same).
