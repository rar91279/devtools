## Why

The third audit (2026-12-15, rounds 44 to 47 plus background, content script, detector, workspace root, hide-secrets and download, `audit-round-48.md`) found no Must fix, three Should fix and one Nice to have. The user approved all four for round 48 ("apply all 4").

1. Open in editor hands custom-scheme links to the inspected tab (`chrome.tabs.update(inspectedTabId, { url })`, `src/sidebar/sidebar-debug-host.ts:1229-1231`, `src/devtools/devtools.ts:484`). That is a navigation of the app's tab, so the page's `beforeunload` "Leave site?" guard may run (unverified in real Chrome): Cancel means no editor while the inspector says "Opened …", and a page paused at a breakpoint may hang the navigation.
2. `vscode://`, `zed://` and `jetbrains://` always report "opened" (`src/shared/editor-link.ts:184-187`, `src/sidebar/editor-open.ts:72-76`, `src/devtools/link-handler.ts:63-67`): `tabs.update` succeeds even when no app handles the scheme.
3. The jetbrains:// fallback guesses the project from the root folder name and its message names only one cause (`src/shared/editor-link.ts:113-118, 193-194`; `src/sidebar/editor-open.ts:24-31`). Case A: no saved root, the dev server publishes `…/e2e/fixtures/aurelia-app`, the link says `project=aurelia-app` while WebStorm has `AureliaDevTools` open. Case B: a 2025.x IDE with a working `/api/file` but a wrong root now gets "install IDE Remote Control".
4. The DevTools link handler pays for a JetBrains port scan it never uses (`src/shared/editor-link.ts:196-197`): up to about 5 s per console link click when the IDE is closed.

Point 5 of the audit (the user's own `dev` script in the fixture `package.json`) is not a task.

Roadmap feature id: `editor-handoff-audit` (roadmap "Next: round 48", item 3). Dependencies: `jetbrains-open-fix` and `editor-opening-fixes` (archived) built the opener and the fallback.

## What Changes

- Finding 1 first: reproduce in real headless DevTools whether the inspected-tab handoff runs the page's `beforeunload` guard or navigates the tab, normal and paused at a breakpoint (design D1). If it does, custom-scheme links open another way that leaves the app tab alone and leaves no empty tab (round 44 bug 6 stays fixed), and the design records which way and why. If it does not, the code stays and the result is recorded.
- Custom-scheme opens announce "Sent <file>:<line> to VS Code. If nothing opens, check that VS Code is installed." (Zed and Custom URL alike) instead of "Opened"; a `shortcut:` comment names the limit (Chrome gives no answer for an external protocol). `http(s)` JetBrains opens that the IDE confirmed keep "Opened".
- The jetbrains:// messages name the project the link used and both causes: the project root is not the folder the IDE has open, or a 2026 IDE needs the "IDE Remote Control" plugin.
- `openEditorUrl` no longer scans JetBrains ports; `openEditorAt` (Open in editor) scans them for its "No JetBrains IDE answers" message, the DevTools link handler does not.

No new permission (unless D1 shows the guard runs and the chosen way needs one, which is then not built and goes back to the user), no new dependency, no manifest change.

Aurelia 1: version-independent; the e2e runs on the v1 fixture first.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: custom-scheme handoff leaves the app page alone; "Sent … to" wording; the JetBrains link messages.
- `devtools-link-handling`: same opener; no port scan.

## Impact

- `src/sidebar/sidebar-debug-host.ts` (`openExternal`), `src/devtools/devtools.ts` (link handler opener) only if D1 changes the way; `src/shared/editor-link.ts` (`openEditorUrl` without the scan, `findJetBrainsIdes` exported for `openEditorAt`), `src/sidebar/editor-open.ts` (messages, the scan), `src/devtools/link-handler.ts` (`shortcut:` comment).
- Tests: `tests/editor-link.spec.ts`, `tests/editor-open*.spec.ts`, `tests/link-handler.spec.ts`; e2e `open-in-editor-devtools.spec.ts` and a `beforeunload` probe spec with a guard page.
- Docs: guide "Open in editor" and the Antora editor page (the new texts, the guard result), `docs/team/architecture.md` (the opener and why), `openspec/specs`.
