## Why

While paused at a breakpoint, the user wants the selected component beside the code, not in another panel (#89). The round 33 spike (archived `2026-12-11-sources-pane-spike`) answered go on both fixtures: Sources takes an "Aurelia" tab next to Scope and Watch, `inspectedWindow.eval` reads the hook while paused (in the paused call frame), stream batches wait for Resume, and `sources.onSelectionChanged` fires at each pause.

Roadmap feature id: `sources-pane` (roadmap "Next: round 34", item 1, branch A). Dependencies: after items 0, 2, 4 and 3 (the hook items); it touches the devtools page, the build config and a new surface only.

## What Changes

- A third `DevtoolsShell` surface, `sources.html` (`src/sources/main.ts`, `sources-app.ts|html`), created from `devtools.ts` with `chrome.devtools.panels.sources.createSidebarPane('Aurelia', …)`.
- It shows the component last selected in the Aurelia panel or the Elements pane in the compact, read-only inspector the Elements pane uses. Empty state: "Shows the component last selected in the Aurelia panel or the Elements pane." Under the header: "Edit values in the Aurelia panel or the Elements pane."
- It reads on show, on its Refresh button and on every `sources.onSelectionChanged` (each pause), so the values shown are the values at the pause.
- The panel and the Elements pane report each selection to the devtools page, which hands the last one to the Sources pane.

Aurelia 1: the same pane and the same e2e on the v1 fixture, three times.

Not included: `chrome.debugger`, Scope or Watch integration, editing in the pane, a tree in the pane, a manifest change.

## Capabilities

### New Capabilities
- `sources-sidebar`: the Aurelia pane in the Sources panel.

### Modified Capabilities
None. The panel and the Elements pane only report their selection to the devtools page; nothing they show changes.

## Impact

New `sources.html`, `src/sources/main.ts`, `src/sources/sources-app.ts|html`; `src/devtools/devtools.ts` (pane creation, last selection, visibility and streaming), `src/sidebar/devtools-shell.ts` or `sidebar-debug-host.ts` (the selection report), `vite.config.mjs` (copy and `input`), `tests/devtools*.spec.ts`, `tests/sources-app.spec.ts`, `e2e/tests/sources-pane-devtools.spec.ts`, `docs/user-guide.md` (a "Sources panel" part under Components), `docs/antora/modules/ROOT/pages/components.adoc`, a screenshot, `CLAUDE.md` (three surfaces). No manifest change, permission, dependency or pre-hook byte; not a recording path.
