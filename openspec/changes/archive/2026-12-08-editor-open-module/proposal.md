## Why

`src/sidebar/sidebar-debug-host.ts` (1777 lines at `af4f624`, the most-changed file of the project) is meant to be the only sidebar module that touches `chrome.*`. It still holds the editor half of Open in editor: building the editor link, calling the editor, copying the path to the clipboard and wording every "did not open" message (`editorChoice`, `notOpened`, `noServiceClass`, `openEditorAt`, `openInEditor`, `openFileInEditor`, and the `EditorTarget`, `EditorFileChoice`, `EditorOpenResult` types that six panel tabs and the inspector import from it). None of that uses `chrome.*`; only finding the source (`locateForEditor`: an eval in the page plus the source locator) does. This change moves the editor half into a plain module next to `EditorOpener`, which already owns the Editor settings and the one Open in editor path every view uses.

Roadmap feature id: `editor-open-module` (roadmap "Next: round 20", item 4; architecture §26 R20-4; `backlog.md` "round-16 candidates" 3; `code-review-rounds-13-14.md` cleanup 2).
Dependencies: none in round 20 (no other round 20 item touches these files). After round 19.

## What Changes

- New `src/sidebar/editor-open.ts` (no `chrome.*`, no DI): the three types, `editorChoice`, `notOpened`, `noServiceClass`, `openEditorAt(path, line, column, prefs)` and `openLocated(located, prefs)` (a located source, a list of same-named files, or an error, to an `EditorOpenResult`), moved from the debug host with the same texts.
- `SidebarDebugHost` keeps `locateForEditor(target)` (now public) and loses `openInEditor`, `openFileInEditor` and `openEditorAt`.
- `EditorOpener.open(target)` locates through the debug host and opens through `openLocated`; `openFile(choice)` calls `openEditorAt`. Every view keeps calling `EditorOpener` as today.
- Importers of the three types and `noServiceClass` (`editor-opener.ts`, `inspector-view.ts`, `services-tab.ts`) import them from `editor-open.ts`.
- Dead code in the touched files removed: the host's unreachable `hook.getAllInfo` branch of the component search (the hook always has `getComponentTree`), and the unused export `DETACHED_REASON` in `property-list.ts`.
- No behaviour change, no visible text change (every message is the same string).

Aurelia 1: works as before.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. The messages and the open flow are unchanged and pinned by `component-source-navigation` and the moved tests; `.openspec.yaml` sets `skip_specs: true`.

## Impact

`src/sidebar/sidebar-debug-host.ts`, `src/sidebar/editor-opener.ts`, new `src/sidebar/editor-open.ts`, `src/sidebar/components/inspector-view.ts` and `src/panel/tabs/services-tab.ts` (imports only), `src/sidebar/components/property-list.ts` (one dead export); `tests/sidebar-debug-host-editor.spec.ts` becomes `tests/editor-open.spec.ts` with the same cases and expected texts, and the one `openInEditor` case in `tests/sidebar-debug-host.spec.ts` moves there. No user guide change.
