## Why

User report after round 44 (2026-12-14): "Could not open the component class in your editor: WebStorm could not find C:/dev/WebstormProjects/AureliaDevTools/e2e/fixtures/aurelia-app/src/components/counter.ts. Check that the project root in Settings is the folder WebStorm has open. The path is copied. Why? -> webstorm is running. fix it".

Measured on the user's machine (`user-bugs-round-45.md`): WebStorm 2026.3.0.1 on 63342 and IntelliJ IDEA 2026.3.1 on 63344 answer `/api/about` 200, `allowUnsignedRequests="true"` is stored, the project is open, and every `/api/file` form answers the built-in server's HTML 404, for files that exist. Read offline from the installed WebStorm (build 263.7307.348): `intellij.platform.builtInServer.impl.jar` has `AboutHttpService` but no `OpenFileHttpService`, and no jar of the installation has it. `/api/file` moved into the "IDE Remote Control" plugin (JetBrains support answer), which is not installed. So the IDE does not serve `/api/file` at all; our "missing" verdict (about 2xx + file 404 = "could not find") is wrong and sends the user to the project root.

The platform still ships the `jetbrains://<tool>/navigate/reference` handler (`com.intellij.navigation.NavigatorWithinProject`), and the user's Windows registers `jetbrains://` for the JetBrains daemon (`jetbrainsd.exe handleUri`).

Roadmap feature id: `jetbrains-open-fix` (roadmap "Next: round 45", item 2). Dependencies: none (`editor-opening-fixes`, archived, built the inspected-tab opener for custom schemes). Takes backlog #101 (JetBrains Toolbox link) and settles Waiting 1 as far as code can.

## What Changes

- Open in editor with the JetBrains preset (or a Custom URL on `/api/file`) still asks `/api/file` first, so IDEs with the plugin or an older platform keep opening directly.
- When the IDE answers `/api/about` 2xx but 403 or 404 for the file, and the file lies inside the project root, the extension opens `jetbrains://<tool>/navigate/reference?project=<project folder name>&path=<relative path>:<line>:<column>` through the inspected tab, the same way it opens `vscode://` and `zed://` links, and says so plainly: what it did, and to install "IDE Remote Control" to open files directly.
- For a file outside the project root (the link takes project-relative paths only), and when the link cannot be handed over, the message says the IDE has no open-file service and names the plugin; no message says "could not find" any more.
- The Settings hint for the JetBrains preset names the plugin next to "Allow unsigned requests".
- Tests stub `fetch` to `localhost:6334x` and the inspected-tab opener; nothing starts a real IDE.

Not built (user): Copy as Markdown, anything that publishes, new permissions (`tabs.update` on the inspected tab is in use since round 44), `chrome.debugger`, new dependencies.

Aurelia 1: works as before; the open path is version-independent.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: the JetBrains answers and messages, the `jetbrains://` fallback, the Settings hint.
- `devtools-link-handling`: Console and other DevTools links take the same `jetbrains://` fallback, else Sources.

## Impact

- `src/shared/editor-link.ts` (`openEditorUrl` outcome for "IDE answers, no file service"; a pure `jetbrainsNavigateUrl(product, projectName, relative, line, column)`), `src/shared/types.ts` (`EditorOpenOutcome` kind renamed from `missing` to `no-file-service`), `src/sidebar/editor-open.ts` (`openEditorAt` fallback and the texts), `src/sidebar/components/settings-page.html|ts` (hint), `src/devtools/link-handler.ts` (the same fallback for DevTools links).
- Tests: `tests/editor-link.spec.ts`, `tests/editor-open*.spec.ts`, the e2e `open-in-editor-devtools` stub IDE (`/api/about` 200, `/api/file` 404, recording tab opener).
- Docs: guide "Open in editor", Antora page for the editor, `docs/team/architecture.md` (the fallback, no new permission), the backlog rows #101 and Waiting 1.
- No change to `manifest.json`, `package.json`, the hook or the pre-hook.
