# Design

## Context

- `inspect(fn)` already lands on the workspace file when one is bound: DevTools maps the function's raw location to the source-mapped original, and `TabbedEditorContainer.showFile` replaces a bound network file with its file-system twin (`workspaces-interop.md` §2.3, §2.4). Function targets (component class, route hooks, messaging callbacks, lifecycle hooks) need no change.
- Stack sites call `chrome.devtools.panels.openResource(bundleUrl, line - 1, column - 1)`. `openResource` does no source-map translation, so the bundle opens. The callback receives `{ isError: true, code: 'E_NOTFOUND' | 'E_FAILED' }` on failure; today it is ignored.
- `SourceLocator.locate(url, line, column)` (open-in-editor) already decodes the map and resolves the original source, but returns only a `SourcePath`.
- `openResource('file:///…')` is refused without the per-extension "Allow access to file URLs" toggle; never used.

## Decisions

**D1 Original URL.** `locate` adds `url` to its success shape: `new URL((sourceRoot ?? '') + source, mapUrl).href` for hierarchical results; sources whose scheme is not hierarchical (`webpack://…`) are kept exactly as written in the map. This is the URL DevTools gives the source-map `UISourceCode`.

**D2 Order for a site.** `openSourceSite(site)`:
1. `locate(site.url, site.line - 1, site.column - 1)`. On success `openResource(located.url, located.line - 1, located.column - 1)`.
2. On a located error (no map, not found, index map) or an `isError` response: `openResource(site.url, site.line - 1, site.column - 1)`.
3. On an `isError` response again: failure.
The workspace step is implicit (DevTools binding). `navigate()` uses the same function when a page lookup returns `{ site }`, mapping `ok` to `true` and a failure to `{ error: message }`, so the `SourceNavResult` contract of function targets is unchanged.

**D3 Result and copy.** `SiteOpenResult = { ok: boolean; message: string }` (same shape as `EditorOpenResult`). Labels: original = `SourcePath.relative` (else the absolute path) + `:line`; bundle = file name + `:line`.
- Original: "Opened src/components/broken-widget.ts:12 in Sources"
- Bundle, no map: "Opened index-a1b2.js:1 in Sources. This is compiled code: the script has no source map."
- Bundle, original not loaded: "Opened index-a1b2.js:1 in Sources. This is compiled code: DevTools has not loaded the original file."
- Failure: "Could not open broken-widget.ts:12 in Sources. Reload the page with DevTools open and try again."
Callers announce `message` through the shell announcer; failures also show inline where the view already has an error line (inspector `navError`).

**D4 Inspector navigation errors.** `NAV_ERRORS` becomes reason + next step; the inline `.notice-error` ends with a link "Why?" to `https://github.com/aurelia/devtools/blob/main/docs/user-guide.md#troubleshooting` (constant next to `PLUGIN_DOCS_URL`, opened with `window.open`):
- Open in Sources, `false`: "Could not open the component class in Sources. Reload the page with DevTools open and try again."
- Reveal in Elements, `false`: "This component is no longer on the page. Select it again."
- Scroll into view, `false`: "This component has nothing rendered to scroll to."
- Open in editor: the opener's own message (item 2 rewrites those).
- A `HookCallError`: "<action sentence above without the next step>: <error>".

**D5 Disabled Open when the class is unknown.** `DefinitionInfo` gains `hasType: boolean` (`typeof definition.Type === 'function'`), read in the existing `getDefinition` pull. When `false`, Open in Sources and Open in editor in the header stay focusable with `aria-disabled="true"` and the title "This Aurelia version does not report the component class, so there is nothing to open.". No extra eval.

## Data flow

Page (stack site already recorded by errors / timeline / message-log) -> panel tab -> debug host `openSourceSite` -> `SourceLocator.locate` (cached scripts and maps) -> `openResource(original)` -> DevTools shows the workspace file if bound, else the original -> callback status -> fallback `openResource(bundle)` -> `SiteOpenResult` -> announcer.

## Contracts (architecture §4)

- `types.ts`: `DefinitionInfo.hasType: boolean`; `export interface SiteOpenResult { ok: boolean; message: string }`.
- `Located` success gains `url: string` (local to `source-locator.ts`).
- No new hook method.

## Aurelia 1 vs 2

Same order for every site on both. v1 sites come from webpack bundles (`webpack:///./src/...` originals). `hasType` is `false` on Aurelia 1 components where the hook has no definition, which keeps today's "Not supported in Aurelia 1" title (that title wins when both apply).

## Performance

First site open per page pays the map load (open-in-editor budget ≤ 1.5 s); later ones ≤ 100 ms plus one `openResource` round trip, two on fallback. Nothing runs on the page.

## Risks

- DevTools' URL for an original differs from D1 (unusual `sourceRoot`) -> `E_NOTFOUND` -> bundle fallback with the honest message; unit test the resolution for Vite, webpack and `/@fs/`.
- DevTools did not load the map (setting off) -> same fallback.
- The seeded `devtools.file_system_paths` preference format may change in Chrome -> the e2e fails loudly in its own spec; product code uses public APIs only.

## Out of scope

`file://` URLs, `setOpenResourceHandler`, clickable stack frames (item 5), editor root detection (item 2), "Select parent" when the element is gone.
