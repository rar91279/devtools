## Why

Open in Sources lands on the original `.ts` file when the app ships source maps (source-navigation phase 1, shipped). Developers then switch to their editor and look for the same file by hand. The user picked "open in editor" (source-navigation phase 2) as item 5 of round 6.

Roadmap feature id: `open-in-editor` (roadmap "Next: source navigation" phase 2 and option (c)/(d); roadmap "Next: round 6", item 5; backlog next-round #33).
Dependencies: `component-source-navigation` (Open in Sources, `getComponentType`, the stack-site `openSite` path), `devtools-settings` (popover, prefs, storage sync), `message-bus-inspection` and `router-inspection` (page-only source lookups), `error-recording` (stack sites).

## What Changes

- An **Editor** group in the Settings dialog of both surfaces: "Project root" (absolute path), "Open with" (VS Code, JetBrains IDEs, Custom URL) and "URL template" (shown for Custom URL), with a hint naming the placeholders.
- An **Open in editor** action next to every Open in Sources: the inspector `⋯` menu (component class), the Router route detail, Messaging subscriber rows and the Timeline error detail.
- Resolution in the extension, no new permission: the page returns the function's source text (`Function.prototype.toString`) or the stack site it already knows; the debug host finds that text in the page's scripts through `chrome.devtools.inspectedWindow.getResources()`, reads the script's `sourceMappingURL`, fetches the map (existing host permissions) and decodes it with a hand-rolled VLQ decoder, joins the original path with the project root, fills the URL template and opens it. When the text cannot be found, a custom element's name is matched against the map's `sources` (`user-card` -> `user-card.ts`) as a fallback.
- Paths outside the project root are never opened.
- Aurelia 1: available wherever Open in Sources is (stack sites such as v1 Messaging subscribers); the inspector action stays unavailable on v1 like Open in Sources.

Out of scope: launching an editor without a URL handler (no native messaging host), the `SourceMap:` HTTP header, index (sectioned) source maps, maps for inline scripts, editing files, a per-project root list, opening HTML views.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: ADDED requirements for Open in editor, resolution, the fallback, the root guard and errors.
- `devtools-settings`: ADDED requirement for the Editor group and its persistence.

## Impact

- Shared: new `src/shared/source-map.ts` (VLQ decode, `originalPositionFor`), new `src/shared/editor-link.ts` (path normalising, root join and guard, template fill).
- UI: `src/sidebar/sidebar-debug-host.ts` (`openInEditor(target)`, script and map cache cleared on navigation), `src/sidebar/components/settings-popover.ts|html`, `src/sidebar/preferences.ts` (`PREF_EDITOR`), `src/sidebar/devtools-shell.ts`, `inspector-view.ts|html`, `router-tab`, `messaging-tab`, `timeline-tab`.
- Hook: none beyond a page-only eval returning `String` of the function the existing lookups already resolve.
- Tests: `tests/source-map.spec.ts`, `tests/editor-link.spec.ts`, debug host, settings popover and tab additions; e2e `e2e/tests/open-in-editor.spec.ts`.
- No new dependency and no new manifest permission (architecture §12 R6-5).
