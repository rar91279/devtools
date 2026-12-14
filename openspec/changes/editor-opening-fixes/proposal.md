## Why

The user tested `dist/` by hand in branded Chrome after round 43 (2026-12-14) and reported three Open in editor bugs that the automated suite never saw:

- Bug 6: "open in Editor (Zed) works only first time, second element -> Open in Editor - only empty chrome Page".
- Bug 7: "First open in Editor opens Zed. Settings says it has to be JetBrains IDE." The editor that opens is not the one Settings shows.
- Bug 8: "Selecting Zed is not persisted", "Selecting VSCode isn't persisted too".

The suite missed them because every e2e test sets the editor through `applySetting(...)` and a Custom `http://` URL served by a local stand-in: no test changes the Editor select the way a person does, reopens Settings to read it back, or opens a `vscode://`/`zed://` link.

Roadmap feature id: `editor-opening-fixes` (roadmap "Next: round 44", item 1). Dependencies: none.

## What Changes

- The Editor select in Settings shows the stored editor on every surface (panel, Elements pane), every time Settings opens, so what Settings shows is what Open in editor uses, and a choice made there is visibly kept.
- Open in editor with a custom-scheme editor (VS Code, Zed, a Custom URL that is not `http(s)`) hands the link to the OS through the inspected tab, as the DevTools link handler already does, instead of `window.open`. It opens no tab and works on the second and every later open.
- Each fix starts with a test that fails today for the reason the user saw: the real select change and read-back, and two opens in a row with the opener stubbed (no real editor is ever started by a test).

Not built (user): any backlog row, Copy as Markdown, auto-open DevTools, the npm helper, the host-permission prompt. No new permission, no `chrome.debugger`, no new dependency.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-settings`: the Editor select shows the stored preset each time Settings opens, on every surface.
- `component-source-navigation`: custom-scheme editor links open through the inspected tab, never through a new window or tab.

## Impact

- `src/sidebar/components/settings-page.html|ts` (Editor select and JetBrains port select binding), `src/shared/editor-link.ts` (`openEditorUrl` default opener), `src/sidebar/editor-open.ts`, `src/sidebar/sidebar-debug-host.ts` (the one `chrome.*` module: opener through `chrome.tabs.update`), `src/devtools/devtools.ts` (link handler keeps its opener).
- Tests: `tests/settings-page.spec.ts`, `tests/editor-link.spec.ts`, `tests/editor-open.spec.ts`, `tests/sidebar-debug-host.spec.ts`, `e2e/tests/open-in-editor-devtools.spec.ts`.
- Docs: `docs/user-guide.md` and the Antora Settings/Open in editor pages if their wording changes.
