# Design

## Context

- Automatic Workspace Folders (Chrome 135+, localhost): the dev server serves `/.well-known/appspecific/com.chrome.devtools.json` = `{ "workspace": { "root": "<absolute folder>", "uuid": "<v4>" } }`. DevTools offers the folder in Sources > Workspace; the user clicks Connect once. Vite (`vite-plugin-devtools-json`) and Angular CLI 19+ serve it.
- `EditorOpener.unavailableReason` returns `NO_PROJECT_ROOT` when `prefs.root` is empty and opens Settings at the root field.
- The debug host already fetches source maps cross-origin with `fetchText` under the existing `host_permissions` (`http://*/*`, `https://*/*`).

## Decisions

**D1 When to read.** On shell attach, after a navigation (`onNavigated`) and after a frame switch, the debug host evaluates `location.origin` in the selected frame (through `evalIn`). Only when the hostname is `localhost`, ends in `.localhost`, is `127.0.0.1` or `[::1]` it fetches the JSON with `fetchText` (one request, no retry). Result cached per origin (including "none"), cleared on navigation. DevTools itself reads the file only on `localhost`; the extension also accepts the loopback IPs because it only uses the value as the editor root, never to connect anything.

**D2 Validation** (`parseDevtoolsJson`, pure): JSON text ≤ 16 KB; `workspace.root` a string ≤ 1,024 characters, absolute (`/…`, `X:\…`, `X:/…`), no `.` or `..` segments, not a bare drive root or `/`, no UNC `\\` prefix. Anything else -> `null`. The value is used only as the editor root, inside the existing root guard (`projectFile`).

**D3 Effective root.** `EditorOpener.detectedRoot: string | null`; `effectiveRoot = prefs.root.trim() || detectedRoot || ''`. `unavailableReason` and `open` use it; `openInEditor` receives `{ ...prefs, root: effectiveRoot }`. Nothing is written to `localStorage` until the user picks "Use this folder" or types a root.

**D4 Settings rows** (Editor group, under "Project root"):
- Root empty, detected: the field's placeholder is the detected path; hint "Detected from your dev server: <root>." and a button "Use this folder" (writes the root, announces "Project root set to <root>").
- Root set and different from the detected one: hint "Your dev server reports a different folder: <root>." and "Use this folder".
- Root set and equal, or nothing detected: no extra row.
- Whenever a root is detected: a second hint line "To edit files on disk from Sources, connect this folder in Sources > Workspace." (no API tells whether it is connected, so the line is always shown while detected).

**D5 Messages** (replace the open-in-editor texts):
- `NO_PROJECT_ROOT`: "Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json."
- `NOT_FOUND`: "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build."
- Several matches: "Several files are named <name>: <first three paths>. Turn on source maps so the exact file can be found."
- No map: "No source map for <script file>. Turn on source maps in your build to open the original file."
- Outside root: "The file <relative or absolute path> is outside the project folder <root>. Check the project root in Settings."
- Opened via the detected root: "Opened <relative path>:<line> in <editor> (project folder from your dev server)".

**D6 Fixtures.** v2 `vite.config.ts` gets an inline plugin with `configurePreviewServer` and `configureServer` serving `{ workspace: { root: <fixture dir>, uuid: '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f' } }` (`vite-plugin-devtools-json` only hooks the dev server and the e2e uses `vite preview`). v1 `server.ts` serves the same shape with `root: import.meta.dir` and its own fixed uuid.

## Data flow

Debug host `evalIn('location.origin')` -> `isLocalOrigin` -> `fetchText(origin + '/.well-known/appspecific/com.chrome.devtools.json')` -> `parseDevtoolsJson` -> cached -> shell sets `editor.detectedRoot` -> Settings rows and `EditorOpener.effectiveRoot` -> existing open path.

## Contracts (architecture §4)

No `types.ts` change. New pure module `src/shared/workspace-root.ts`: `isLocalOrigin(origin: string): boolean`, `parseDevtoolsJson(text: string): string | null`. Debug host: `detectWorkspaceRoot(): Promise<string | null>`.

## Aurelia 1 vs 2

Identical; the file is served by the dev server. The v1 fixture proves it.

## Performance

One eval and at most one small fetch per origin per navigation, off the critical path (not awaited by selection or tree loads).

## Risks

- The extension fetch is blocked by CORS -> task 1.1 checks; if blocked, read the file from the page with a hook method `fetchWorkspaceJson()` that stores the text on the hook and is read by the next eval (same origin, no CORS).
- A dev server publishes a wrong root -> the root guard still applies; Settings shows the detected value and the user can type another.
- Privacy: the root is a local path; it is never sent anywhere except into the editor URL the user configured.

## Out of scope

Connect the folder in Sources, detect connection, remote dev hosts, pick buttons for several matches, `setOpenResourceHandler`.
