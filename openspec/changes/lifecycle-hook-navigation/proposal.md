## Why

The inspector's Lifecycle hooks section lists which hooks a component implements but offers no way to jump to them; the user asked for Open in Sources and Open in editor per hook (backlog "## round-7" item 1). The header's Open in editor, the action with the most DevEx value, is only in the `⋯` menu and has no shortcut (`ux-audit-round-7.md` findings 7 and 9).

Roadmap feature id: `lifecycle-hook-navigation` (roadmap "Next: round 7", item 3; backlog round-7 #1; architecture §13 R7-3).
Dependencies: `component-source-navigation`, `open-in-editor`, item 1 `workspace-first-sources` (outcome copy), item 2 `workspace-editor-root` (effective root).

## What Changes

- Each implemented row in Lifecycle hooks gets "Open in Sources" and "Open in editor" icon buttons; hooks that are not implemented get none.
- A page lookup `getLifecycleHookSource(componentKey, hook)` returns the hook function (own instance property first, then the prototype chain up to, not including, `Object.prototype`), so inherited hooks open in the base class.
- Open in Sources uses `inspect(fn)` (DevTools shows the workspace or original file); Open in editor sends the function text through the existing `SourceLocator`.
- The inspector header shows Open in editor as its own icon button next to Open in Sources, with the new shortcut Alt+Shift+O; the `⋯` menu items show their shortcuts.
- Aurelia 1 and 2: the lookup reads `controller.viewModel` on both.

Out of scope: bindings and template expressions (no reliable location), hooks on custom attributes' own rows (the inspector shows the selected custom element only), text labels next to header icons (round-8 candidate), moving Copy as JSON into the menu.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: ADDED lifecycle hook targets.
- `component-inspector`: ADDED hook row actions, header editor icon, Alt+Shift+O.

## Impact

- Hook: `getLifecycleHookSource` in `src/hook/install.ts` (next to `getLifecycleHooks`).
- Debug host: `openLifecycleHook(id, hook)`; `EditorTarget` gains `{ kind: 'lifecycle'; id; hook; componentName }`.
- UI: `inspector-view.ts|html`, `sidebar-app.css`.
- Tests: hook unit, debug host, inspector; e2e in `inspector-devtools.spec.ts` and `open-in-editor-devtools.spec.ts`.
- Docs: user guide Inspector and Keyboard shortcuts, Antora `components.adoc`, `shortcuts.adoc`.
- No new dependency, no manifest change.
