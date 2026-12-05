## Why

Round 7 made the extension's own links open the right file (workspace, then source-mapped original, then bundle) and gave Open in editor a project folder from the dev server. Links that DevTools itself draws (Console stack traces and messages, Network initiators, Performance call frames) still open only in Sources. Chrome lets one extension per DevTools window handle those clicks (`chrome.devtools.panels.setOpenResourceHandler`), and the user chooses which one in DevTools Settings > Preferences > Extensions > "Link handling". The extension already knows how to turn a page URL and line into an editor URL, so it can offer "every DevTools source link opens in my editor" with no new permission (`backlog.md` round-8 candidate 1, `workspaces-interop.md` §2.6 and §8.5).

Roadmap feature id: `devtools-link-handler` (roadmap "Next: round 8", item 1; architecture §14 R8-1).
Dependencies: round 7 `workspace-first-sources` (original-URL rules, `openResource` status), `workspace-editor-root` (`com.chrome.devtools.json` root, `workspace-root.ts`), `open-in-editor` (`editor-link.ts`, `SourceLocator`, editor presets).

## What Changes

- The devtools page registers one open-resource handler per DevTools window at startup. The panel and the Elements pane never register one.
- A clicked DevTools link is resolved to a project file: a page script with a source map is mapped to its original position; a source-map original or other page-origin file (`http://localhost:5173/src/app.ts`, `webpack:///./src/app.js`) is taken as a project path. The file is joined with the effective project root (saved root, else the detected dev-server root) and opened with the editor preset from Settings.
- Everything the editor cannot open (no project folder or URL template, compiled code without a source map, files of other origins, files outside the project folder, `debugger://` and extension URLs) is revealed in Sources with `openResource`, so a click is never lost.
- Settings > Editor gets one hint line that tells the user how to turn it on.
- Aurelia 1 and 2: independent of the framework (it handles any link on any page DevTools inspects, also without Aurelia).

Out of scope: an own on/off switch in Settings (ask user), a scheme-specific registration (the undocumented second argument), feedback inside DevTools for links that fell back to Sources, `file://` access.

## Capabilities

### New Capabilities
- `devtools-link-handling`: handling DevTools source-link clicks in the editor.

### Modified Capabilities
- `devtools-settings`: ADDED Link handling hint in the Editor group.

## Impact

- New `src/devtools/link-handler.ts` (resolution, all browser calls injected); `src/devtools/devtools.ts` registers it and clears the root cache on `onNavigated`.
- `src/sidebar/sidebar-debug-host.ts`: `fetchText` and `openEditorUrl` (no `chrome.*` in them) move to `src/shared/editor-link.ts` so `devtools.ts` reuses them; no behaviour change. `devtools.ts` lists page scripts itself with `chrome.devtools.inspectedWindow.getResources` (the only `chrome.*` calls stay in `devtools.ts` and the debug host).
- `src/sidebar/components/settings-page.html|ts`: hint line.
- Tests: `tests/link-handler.spec.ts`, `tests/settings-page.spec.ts`; e2e `e2e/tests/link-handler-devtools.spec.ts`.
- No new dependency, no manifest change, no `chrome.debugger`.
