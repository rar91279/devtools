## Why

A `@lifecycleHooks` class (logging, auth, analytics) runs its `binding`, `attaching` or `loading` for every component it applies to. The inspector's Lifecycle hooks list shows only the component's own methods, so a hook that runs "from nowhere" cannot be traced. Closes backlog #72.

Roadmap feature id: `lifecycle-hook-classes` (roadmap "Next: round 29", item 4). Dependencies: none (before `open-template`, which touches the same inspector and editor files).

## What Changes

- Aurelia 2: under each hook name, the Lifecycle hooks section lists the `@lifecycleHooks` classes that run it for this component ("also runs AuditHooks.loading()"), each with Open in Sources and Open in editor at the right end of the row.
- A hook the component does not implement but a class does is listed too.
- Read from the controller's public `lifecycleHooks` (no resolve, no create). Panel and Elements pane.
- Aurelia 1: unchanged (no such concept); the guide's "Aurelia 1 differences" says so.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: MODIFIED "Implemented lifecycle hooks only"; ADDED "Lifecycle hook classes".
- `component-source-navigation`: ADDED "Open a lifecycle hook class method".

## Impact

`src/hook/component-extras.ts` (`extractLifecycleHooks`), `src/hook/lifecycle.ts` (`lifecycleHookSource`), `src/hook/install.ts` (hook call signature), `src/shared/types.ts` (`LifecycleHookInfo.classes`), `src/sidebar/editor-open.ts` (`EditorTarget` `lifecycle.classIndex`), `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/components/inspector-view.ts|html`, unit tests, e2e on the v2 fixture, guide Components, Antora `components.adoc`. No permission, dependency or pre-hook byte; not a recording path.
