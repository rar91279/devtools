## Why

Open in editor does nothing until the user types a Project root; the first click opens Settings at an empty field. Dev servers that support Chrome's Automatic Workspace Folders already publish the project folder in `/.well-known/appspecific/com.chrome.devtools.json` (`workspace.root`). The editor's error messages ("Could not find this code in the page's scripts.", "Several files match …") also give no next step (`ux-audit-round-7.md` findings 2 and 3, `workspaces-interop.md` §3.2 and §4).

Roadmap feature id: `workspace-editor-root` (roadmap "Next: round 7", item 2; architecture §13 R7-2).
Dependencies: `open-in-editor` (`EditorOpener`, `SourceLocator`, `fetchText`), `devtools-settings` (Editor group), `iframe-apps` (`evalIn`), item 1 `workspace-first-sources` (shared locator change).

## What Changes

- The debug host reads `{origin}/.well-known/appspecific/com.chrome.devtools.json` for local origins only and validates `workspace.root`.
- `EditorOpener` uses the saved root, else the detected root. The detected root is never saved on its own.
- Settings > Editor shows where the root comes from, offers "Use this folder", and tells the user how to connect the folder in Sources > Workspace.
- Plainer editor messages with a next step.
- Both e2e fixtures serve `com.chrome.devtools.json` (no new package).
- Aurelia 1 and 2 alike (the file belongs to the dev server, not the framework).

Out of scope: connecting the folder in Sources for the user (impossible from an extension), detecting whether a folder is connected (no API), non-local origins, pick buttons for several matching files (round-8 candidate), `setOpenResourceHandler`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: ADDED detected root and editor messages.
- `devtools-settings`: ADDED detected root row in the Editor group.

## Impact

- New pure `src/shared/workspace-root.ts` (`isLocalOrigin`, `parseDevtoolsJson`).
- `src/sidebar/sidebar-debug-host.ts` (`detectWorkspaceRoot()`, cache per origin, cleared on navigation), `src/sidebar/editor-opener.ts` (`detectedRoot`, effective root, messages), `src/sidebar/source-locator.ts` (`NOT_FOUND` text), `settings-popover.ts|html` (moved to the Settings page by item 4; whichever lands second carries the row over), `devtools-shell.ts` (detect on attach and navigation).
- Fixtures: `e2e/fixtures/aurelia-app/vite.config.ts` inline plugin, `e2e/fixtures/aurelia1-app/server.ts` route.
- Tests: `tests/workspace-root.spec.ts`, debug host, editor opener, settings; e2e `e2e/tests/open-in-editor-devtools.spec.ts` gains detection cases.
- No new dependency, no manifest change (fetch is covered by `host_permissions`).
