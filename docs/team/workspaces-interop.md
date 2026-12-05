# Sources and Chrome Workspaces: navigation strategy

Owner: Architect. Status: decided for round 7, input for the Analyst. Written 2026-12-05.
Sources checked: Chrome extension reference for `chrome.devtools.panels` and `chrome.devtools.inspectedWindow`; developer.chrome.com "Workspaces" and "Automatic Workspace connection"; devtools-frontend `docs/ecosystem/automatic_workspace_folders.md`; devtools-frontend source (`front_end/panels/common/ExtensionServer.ts`, `front_end/models/extensions/ExtensionAPI.ts`, `front_end/panels/sources/TabbedEditorContainer.ts`), main branch.

## 1. Summary

- No new permission is needed. The extension never has to know the workspace file itself: when DevTools has bound a workspace file to a page file, Sources shows the workspace file for **any** request that targets the page file. `inspect(fn)` and `openResource(url)` both go through `TabbedEditorContainer.showFile`, which runs `uiSourceCode = binding ? binding.fileSystem : uiSourceCode`.
- So "prefer the workspace" means: always navigate to the **source-mapped original URL** (or a function, through `inspect()`), never to the bundle position when a map exists, and never to a `file://` URL. DevTools does the last step to the workspace file.
- `openResource('file:///...')` is refused ("Permission denied") unless the user turns on "Allow access to file URLs" for the extension. Do not use it.
- The extension cannot see whether a workspace is connected (no API, file-system projects are left out of `getResources`). It can read the dev server's `com.chrome.devtools.json` and use `workspace.root` as the editor project root.
- Two bugs to fix in round 7: `openSite` ignores the `openResource` result and always reports success; stack sites (errors, Timeline, bound listeners) open the **bundle** line, not the original file.

## 2. What the platform gives us (verified)

### 2.1 `chrome.devtools.panels.openResource(url, line, column?, callback?)`

- Line and column are 0-based (column since Chrome 114; the manifest minimum is 111, older builds ignore it). A Promise form exists since Chrome 152; we keep the callback.
- Server side (`ExtensionServer.onOpenResource`):
  1. `WorkspaceImpl.uiSourceCodeForURL(url)`. If found and the extension may see it, `Revealer.reveal(uiSourceCode.uiLocation(line, column))`.
  2. Otherwise `resourceForURL(url)`, then `NetworkLog.requestForURL(url)` (opens the Network request).
  3. Otherwise `E_NOTFOUND`.
- Any URL DevTools has a `UISourceCode` for works: network files, source-map originals (`http://localhost:4173/src/app.ts`, `webpack:///./src/app.js`), snippets are not in scope.
- No source-map translation happens: a bundle URL with a bundle line opens the bundle at that line.
- The callback **does** receive the server response. In callback mode an error status (`{ isError: true, code: 'E_NOTFOUND' | 'E_FAILED', ... }`) is passed to the callback (`ExtensionAPI.ts`: `callbackArg?.call(this, response)` after `checkErrorAndReject` with no `reject`). Today `openSite` resolves `true` regardless, so a miss is never reported and never falls back.
- `file:` URLs: `extensionAllowedOnContentProvider` always ends with `extensionAllowedOnURL(contentURL)`, and `RegisteredExtension.isAllowedOnTarget` rejects `file:` without `allowFileAccess` (the per-extension "Allow access to file URLs" toggle). A workspace `UISourceCode` has a `file:///` URL, so it is denied by default even when its network twin is allowed.

### 2.2 `chrome.devtools.inspectedWindow.getResources()`

- Lists `UISourceCode`s of the Network and ContentScripts projects plus each frame's resource tree. File-system (workspace) projects are **not** listed; `Resource.url` is `contentURL()`, never a `file://` path for a workspace file.
- Consequence: no way to list workspace files or to check whether a binding exists.

### 2.3 `inspect()` from `inspectedWindow.eval`

- Command Line API is available to `eval`. `inspect(fn)` reveals the function's raw location, which `DebuggerWorkspaceBinding` maps to the source-mapped original, and the Sources panel then swaps to the bound workspace file (§2.4). This is what Open in Sources already does for components, routes, messaging callbacks, and will do for lifecycle hooks (backlog round-7 item 1). No change needed there.

### 2.4 How Sources picks the workspace file

- `PersistenceImpl` keeps bindings `{ network, fileSystem }`. `Automapping` creates them by matching the URL path suffix of a network or source-map `UISourceCode` against files in connected folders, and checks content (for source-mapped files, `sourcesContent` against the file on disk).
- `TabbedEditorContainer.showFile`, `#showFile` and `#addUISourceCode` all replace a bound network file with `binding.fileSystem`; `#onBindingCreated` swaps an open network tab for the file-system tab. So both `inspect()` and `openResource(networkOrOriginalUrl)` land in the workspace file, and edits there save to disk.
- If no binding exists, the original (source-mapped) file opens read-only; without a map, the served file or bundle.

### 2.5 Automatic workspace folders (`com.chrome.devtools.json`)

- DevTools fetches `/.well-known/appspecific/com.chrome.devtools.json` only when the inspected origin is `localhost`. Chrome M-135 or later. Controlled by `chrome://flags` "DevTools Project Settings" and "DevTools Automatic Workspace Folders" (on in current stable; users can disable them).
- Format: `{ "workspace": { "root": "<absolute non-root project folder>", "uuid": "<v4 uuid>" } }`. Root must be absolute, no `.`/`..`, not a drive root, not a UNC path, not the home or profile folder or other blocked system folders.
- The folder is **offered**, not connected: Sources > Workspace shows it with a Connect button, and Chrome asks the user to allow edit access to the folder. After that it reconnects automatically on that origin. Manual folders (Add folder) work the same way for mapping.
- Vite: `vite-plugin-devtools-json` serves the file in dev. Angular CLI 19+ serves it built in.

### 2.6 `chrome.devtools.panels.setOpenResourceHandler(handler)`

- Lets the extension handle clicks on source links anywhere in DevTools (Console stack traces, Sources, Network initiators) once the user picks it in DevTools Settings > Preferences > Extensions > "Link handling". The handler gets a `Resource` (its `url`) and a line number. No permission needed. This is the natural place to offer "open every DevTools source link in my editor" through the existing editor presets.

## 3. Resolution order

### 3.1 Open in Sources

| Target | Today | Round 7 |
|---|---|---|
| Function (component class, route hook, lifecycle hook, messaging callback) | `inspect(fn)` | unchanged; DevTools maps to original and then to workspace |
| Site from a stack (error, Timeline row, bound listener) | `openResource(bundleUrl, line, column)` | 1. map with `SourceLocator.locate` to the original; `openResource(originalUrl, line, column)`. 2. on error status or no map, `openResource(bundleUrl, ...)`. 3. on error, report "Could not open <file:line> in Sources" |

- `originalUrl` must be the URL DevTools gives the source-map `UISourceCode`: `new URL(sourceRoot + source, mapUrl).href`, with `webpack://` and other non-hierarchical schemes kept as written. `SourceLocator.locate` already resolves this but converts it to a `SourcePath`; expose the resolved URL as well (one extra field on the `Located` success shape).
- Never build `file://` URLs for Sources.
- The workspace step is implicit: if a folder is connected and bound, step 1 shows the workspace file.
- `openSite` must read the callback argument: `response?.isError` means failure (return `{ error }` with a plain message), anything else is success.

### 3.2 Open in editor

1. File path: source-mapped original (existing `SourceLocator` + `sourcePath`), joined with the project root (`projectFile`).
2. Project root: the saved Settings root if set; else the **detected workspace root** of the inspected localhost origin (§4); else open Settings at the root field, as today.
3. Fallback when no map: `byName` lookup (existing), then the "not found" message.

The editor never needs the bundle position; when only a bundle is available the message says so ("No source map for index-xyz.js. Ship source maps to open the original file.").

## 4. Using `workspace.root` as the editor project root

- Read it from the inspected page's origin, only when the origin host is `localhost` (same rule as DevTools, so nothing is fetched from real sites): `GET {origin}/.well-known/appspecific/com.chrome.devtools.json`.
- How to fetch: through the existing `fetchText` (the same path the source-map loader uses from the extension page). If the dev server's CORS rules block the extension origin, fall back to a page-side fetch through the hook (same origin, no CORS), storing the result on the hook and reading it with the next eval. Cache per origin, clear on navigation like `SourceLocator.clear()`.
- Validate: `workspace.root` is a non-empty absolute path (`/...` or `X:\...`/`X:/...`), at most 1 KB; ignore anything else. Never send it anywhere except into the editor URL the user already configured.
- Use: `EditorOpener` computes an effective root `prefs.root.trim() || detectedRoot`. Do not write it into `localStorage` silently; the Settings page shows "Detected from the dev server: C:\dev\my-app" under the root field with a "Use this folder" button, and the root field placeholder shows it. `unavailableReason` only reports `NO_PROJECT_ROOT` when both are empty, which removes the main Open in editor dead end for Vite and Angular apps.
- Paths in maps that are relative (`../../src/app.ts` resolved to `/src/app.ts`) join onto the root as today; `/@fs/` and `file:` sources are absolute already and only need to be inside the root.
- UX hint (no API to detect connection): when a root is detected, Open in Sources can show a one-time tip "To edit this file on disk, connect C:\dev\my-app in Sources > Workspace." Hide it once dismissed.

## 5. Fixtures

- v2 (`e2e/fixtures/aurelia-app`, Vite preview 4173/4174): add a small inline plugin in `vite.config.ts`, no new package (`vite-plugin-devtools-json` only hooks the dev server, and the e2e servers use `vite preview`):

  ```ts
  const devtoolsJson = {
    name: 'devtools-json',
    configurePreviewServer(server) {
      server.middlewares.use('/.well-known/appspecific/com.chrome.devtools.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ workspace: { root: __dirname, uuid: '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f' } }));
      });
    },
  };
  ```

  Use the same middleware in `configureServer` for `bun run dev`. Root is the fixture folder (it holds `src/`), which matches the map sources `../../src/*.ts` resolved to `/src/*.ts`. Keep it behind a fixed uuid so DevTools treats it as the same project on every run.
- v1 (`e2e/fixtures/aurelia1-app/server.ts`, 4175): one extra route with `root: import.meta.dir`. Its webpack maps use `webpack:///./src/...` and have `sourcesContent`.
- Note on the v2 fixture: the Aurelia Vite plugin adds `*.$au.ts` sources (the template wrapper). They have no file on disk, so they never bind; class code maps to the real `*.ts` and binds. Templates (`*.html`) are inlined strings with no map entry: an "Open template" action would need the root plus the convention name, not a map (out of scope for this round).

## 6. Testing in real DevTools with Playwright

Unit (bun test):
- `openSite`: callback with `{ isError: true, code: 'E_NOTFOUND' }` gives `{ error }`; with `undefined` gives `true`; fallback order original then bundle (assert the `openResource` mock calls by URL and 0-based line).
- `SourceLocator.locate` returns the resolved original URL for relative, `webpack://` and `/@fs/` sources.
- Detected root: parse/validate the JSON, localhost-only, effective root precedence, `unavailableReason`.

E2E (`launchWithDevTools`, headless, extension from `dist/`):
1. **Original file instead of bundle for stack sites.** Trigger the broken widget error, Open in Sources from the error row, assert with `SOURCES_SELECTION` that the URL ends in `src/components/broken-widget.ts` (today it would be `assets/index-*.js`). Same for a Timeline row with a site.
2. **Workspace file wins.** Connecting a folder needs a native permission prompt, which headless cannot click. Seed it instead: before launch, write `Default/Preferences` in the temp profile with `"devtools": { "file_system_paths": { "<fixture dir>": "" } }`, the pref Chrome uses for folders added in Sources > Workspace. DevTools then loads the folder at startup without a prompt. Assert that `SOURCES_SELECTION` reports a `file:///.../aurelia-app/src/components/user-card.ts` URL after Open in Sources on `user-card`, through both `inspect()` (component header) and `openResource` (error site). If the pref format changes in a Chrome update, this test fails loudly and the rest of the suite is unaffected; keep it in its own spec (`workspace-devtools.spec.ts`).
3. **Automatic folder is offered.** With the fixture serving `com.chrome.devtools.json`, assert on the DevTools frontend (CDP to the `devtools://` target) that the automatic file system manager has picked up the root, e.g. `(await import('./models/persistence/persistence.js')).AutomaticFileSystemManager.AutomaticFileSystemManager.instance().automaticFileSystem?.root`. Internal API: guard the test with a skip when the module path is missing.
4. **Editor root detection.** Without a saved root, Open in editor on `user-card` builds an editor URL starting with the fixture path (intercept the JetBrains `http://localhost:63342/...` request with `context.route`), and the Settings page shows the detected folder.

Never set `HEADED`; never touch ports 4180/4181.

## 7. Limits

- Localhost only for automatic folders (DevTools rule; we follow it for root detection too). Remote dev boxes, `127.0.0.1` or custom hostnames need a manual folder in Sources and a manual editor root.
- The user still clicks Connect and allows folder access once per project; the extension cannot do it and cannot see whether it happened.
- Binding needs matching content: a stale build, a transpiled-only map without `sourcesContent`, or a dev server that rewrites files on the fly (for example the `*.$au.ts` wrappers) shows the read-only original instead. That is the correct fallback, not an error.
- Opening `file://` in Sources would need the user's "Allow access to file URLs" toggle; we do not ask for it.
- Minified production builds without maps open at the bundle position only.
- `setOpenResourceHandler` is one handler per DevTools and the user must select it; it is an opt-in extra, not part of the resolution order.
- Chrome internals used in e2e (§6 steps 2 and 3) are not a stable API; product code uses only public `chrome.devtools.*`.

## 8. Decisions for the round-7 backlog

1. Fix `openSite` to honour the `openResource` response (bug, S).
2. Stack sites open the source-mapped original first, bundle second (S, reuses `SourceLocator`).
3. Detected workspace root as the fallback editor root, shown on the Settings page (M, needs fixture routes).
4. Fixture `com.chrome.devtools.json` for v2 and v1, and `workspace-devtools.spec.ts` (M).
5. Later, opt-in: register `setOpenResourceHandler` so DevTools source links open in the configured editor (S, after 1 to 4).
No manifest change.
