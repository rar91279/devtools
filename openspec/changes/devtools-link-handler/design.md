# Design

## Context

Verified on 2026-12-05 against the Chrome reference for `chrome.devtools.panels` and devtools-frontend main (`front_end/models/extensions/ExtensionAPI.ts`, `front_end/panels/common/ExtensionServer.ts`, `front_end/ui/legacy/components/utils/Linkifier.ts`).

- Signature in the frontend: `setOpenResourceHandler(callback?: (resource: Resource, lineNumber: number, columnNumber: number) => unknown, urlScheme?: string)`. The public reference documents only `(resource, lineNumber)`; `columnNumber` and `urlScheme` are undocumented. Calling it again replaces the handler; calling it with no argument removes it.
- Line and column are **1-based**, and the frontend sends `undefined` when the 0-based value is 0 (`lineNumber ? lineNumber + 1 : undefined`). So line 1 and column 1 arrive as `undefined`.
- `resource.url` is the link's content URL: for a script location, the URL of the `UISourceCode` DevTools shows (source-map original when a map exists, otherwise the script); for a plain URL link, that URL (type `other`).
- The frontend keeps one registration per extension **origin** per DevTools window (`linkHandlers.set(registration.origin, …)`), bound to the port of the frame that registered last. Each DevTools window (one per inspected tab) runs its own devtools page and needs its own registration.
- The user's choice is the DevTools setting `open-link-handler` (Settings > Preferences > Extensions > "Link handling", "Auto" by default, then each registered extension by its manifest name, here "AureliaDevTools"). It is a DevTools setting, so it applies to every DevTools window of the profile.
- When the extension is chosen, its "Open using AureliaDevTools" action moves first and a click runs it **instead of** revealing in Sources; "Reveal in Sources panel" stays in the link's context menu. When it is not chosen, "Open using AureliaDevTools" is still in the context menu of every link.
- The frontend only forwards a link the extension may see (`extensionAllowedOnContentProvider` / `extensionAllowedOnURL`): never `file:` without the "Allow access to file URLs" toggle, never `devtools://`, `chrome://`, other extensions, service-project (`debugger:///VM…`) or synthesized `//# sourceURL` scripts. For those the click does nothing at all (the frontend posts nothing). We cannot change that.
- Another extension registered for all schemes (for example an IDE bridge) makes DevTools log "DevTools extension 'X' registered with setOpenResourceHandler for all schemes, which is already registered by 'Y'" in the DevTools console; only the chosen one runs on click.
- Available in every Chrome the manifest allows (the API predates MV3; minimum 111 unchanged). No permission.
- Our own `openResource` calls go through `ExtensionServer.onOpenResource` -> `Revealer.reveal`, not through the Linkifier, so a fallback from the handler can never call the handler again.

## Decisions

**D1 Register in the devtools page only.** `devtools.ts` calls `chrome.devtools.panels.setOpenResourceHandler(handle)` once at load (guarded by `typeof === 'function'`). The devtools page lives as long as the DevTools window; the panel loads only when first shown and the pane can be closed, and either registering would replace the devtools page's port. Several DevTools windows: each devtools page registers for its own window and resolves links against its own inspected tab.

**D2 Resolution (`src/devtools/link-handler.ts`).** `createLinkHandler(deps)` returns `(resource, lineNumber?, columnNumber?) => Promise<LinkOutcome>`; line and column default to 1. Deps: `prefs()` (editor prefs from `localStorage`, `PREF_EDITOR`), `detectRoot()`, `locate(url, line0, column0)` (`SourceLocator`), `inspectedOrigin()`, `openEditor(url)`, `openInSources(url, line0, column0)`.
1. If `unavailableReason` (no effective root or no valid template, same rules as `EditorOpener`) -> Sources.
2. `locate(url, line - 1, column - 1)`. A `{ file }` result -> editor at the mapped line and column.
3. Otherwise, if the URL's path ends in `.js`, `.mjs` or `.cjs` -> Sources (compiled code without a map: there is no project file to open).
4. Otherwise, if the URL is `webpack://…`, or its origin equals the inspected page's origin -> `sourcePath(url, '', url)` -> editor at `line`, `column`.
5. `file:` URLs (only if the user allowed file access) -> absolute path -> editor.
6. `projectFile(root, path)` null (outside the project folder) or anything else -> Sources.
Sources = `openResource(url, line - 1, column - 1)`; its status is read, as R7-1 requires.

**D3 Project root in the devtools page.** Saved root first, else the detected root: the devtools page fetches `com.chrome.devtools.json` with the same `isLocalOrigin`, `WORKSPACE_JSON_PATH` and `parseDevtoolsJson` (round 7 R7-2), at most once per origin and page load, cleared on `chrome.devtools.network.onNavigated`. Prefs are read on every click (no cache, so Settings changes apply at once).

**D4 Opening the editor without a click in our page.** The handler runs from a frontend message, not a user gesture in the devtools page. `http(s)` templates (JetBrains) use `fetch(url, { mode: 'no-cors' })`, which needs no gesture. Custom schemes (`vscode://`, `zed://`) use `window.open` from the devtools page; spike 1.1 checks whether Chrome launches it there. If it is blocked, the devtools page asks the background service worker to run `chrome.tabs.update(inspectedTabId, { url })`, which hands the external-protocol URL to the OS without leaving the page and needs no `tabs` permission. Same editor URL either way (`editorUrl`).

**D5 Settings hint.** Settings > Editor, after the existing hint: "To open links from the Console and other DevTools panels in your editor, choose AureliaDevTools in DevTools Settings > Preferences > Extensions > Link handling." Static text, both surfaces.

**D6 No feedback inside DevTools.** The devtools page has no visible UI; a link that falls back opens in Sources exactly as DevTools would have, which is the feedback. Nothing is logged to the page console.

## Data flow

DevTools link click -> frontend `handleOpenURL` -> port message `open-resource` -> devtools page `handle(resource, line, column)` -> `SourceLocator` (map fetch through `fetchText`) -> editor URL -> `fetch`/`window.open` (or background `tabs.update`), else `openResource` -> Sources.

## Contracts (architecture §4)

No `types.ts` change, no hook method. New internal type in `link-handler.ts`: `type LinkOutcome = { opened: 'editor'; url: string } | { opened: 'sources'; reason: 'no-editor' | 'compiled' | 'other-origin' | 'outside-root' | 'not-found' }` (returned for tests only).

## Aurelia 1 vs 2

Framework-independent. Works on Aurelia 1 (webpack `webpack:///./src/…` originals) and Aurelia 2 (Vite `/src/…` originals) and on pages without Aurelia.

## Performance

First click per script: one map fetch (as Open in editor, ≤ 1.5 s); cached ≤ 100 ms. Devtools page bundle grows by `SourceLocator` and `editor-link` (budget: `build/devtools.js` +10 KB minified at most). Nothing runs until a click.

## Risks

- The undocumented `columnNumber` disappears or shifts: treated as optional, defaults to 1 (unit test with `undefined`).
- Custom-scheme editors blocked without a gesture: spike 1.1 and the background fallback (D4).
- Workspace-bound `file:` locations are not forwarded by DevTools (no file access): the click does nothing; documented in the user guide; spike 1.2 checks whether Console links use the network or the file-system location.
- The user forgets that clicks now go to the editor: Settings hint and user guide say how to switch back ("Auto").
- After an extension update the open DevTools window keeps the old registration until DevTools is reopened: user guide note.

## Out of scope

An own on/off switch (ASK USER 1), `urlScheme` registrations, a status toast for fallbacks, `file://` URLs, any new permission.
