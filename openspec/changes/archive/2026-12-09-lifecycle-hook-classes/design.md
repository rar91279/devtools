# Design

## Context

HEAD `6ef4acb` (product code as `bc19273`; names binding, lines not). `controller.lifecycleHooks` is a public getter (`runtime-html/src/templating/controller.ts:87`) holding `{ [hookName]: LifecycleHooksEntry[] }`, each entry with public `definition.Type` and `instance` (`lifecycle-hooks.ts:17-32`). The Router tab reads it for route hooks (`router.ts:190`, :227). The inspector's list: `component-extras.ts` `extractLifecycleHooks` (:16-49), `LifecycleHooksSnapshot` (`types.ts:228`), `inspector-view.ts` `hookRows` (:1456), `inspector-view.html:288-`. `lifecycleHookSource` (`lifecycle.ts:12`) returns the view-model's method; `getLifecycleHookSource` (`install.ts:958`). The v2 fixture registers `AuditHooks` with `loading()` globally (`audit-hooks.ts`, `main.ts:53`).

## Decisions

**D1 Snapshot.** For every hook name `extractLifecycleHooks` already knows, it reads `controller.lifecycleHooks?.[hook]` and adds `classes: [{ name, index }]` (name from `definition.Type.name`, index the entry's position) when the array is not empty. A hook only a class implements is added as a row with `implemented: false` and its `classes`. Router hooks (round 25) are read the same way when an entry is a route hook class; no hook is listed twice. Aurelia 1 has no `lifecycleHooks`: nothing changes.

**D2 Source.** `lifecycleHookSource(controller, hook, classIndex?)` returns `controller.lifecycleHooks[hook][classIndex].instance[hook]` when the index is given, else today's method. `getLifecycleHookSource` takes the optional index. `EditorTarget` `lifecycle` gains `classIndex?`; `locateForEditor` passes it through.

**D3 Rendering.** Under a hook row, one sub-row per class, one 12px step in: text "also runs AuditHooks.loading()" (or "runs AuditHooks.loading()" on a row the component does not implement itself), then the shared `open-actions` with Open in Sources and Open in editor, aria-labels naming the class and hook. The section header count stays the number of hook names. Panel and Elements pane (shared component).

## Risks

A minified production build shortens class names; the row then shows what `definition.Type.name` gives, as the Router tab already does.

## Build notes

- Aurelia's lookup (`LifecycleHooks.resolve`) keys every registered class by every method name on its prototype, so `AuditHooks.loading` sat in the lookup of every component. The router calls `canLoad`/`loading`/`loaded`/`canUnload`/`unloading` only on a component a route renders, so a router hook class is listed only when the component's container's parent owns a non-root `IRouteContext` (`RouteContext._createComponentAgent` builds the routed component in a child of its context's container; the app sits under the root context, whose hooks never run). Found by the "Internals rows" e2e on `app`; new requirement "Router hook classes only on routed components".
- A hook only a class runs is listed without buttons of its own. The hook rows' own buttons moved into the shared `open-actions` at the right end, so hook rows and class rows line up (round rule).
- Each hook and its class rows sit in one `.hook-group`, so the section's direct rows still start one step right of the header (the indent e2e measures direct children); the class row is one 12px step further in.
- The editor target for a class carries `classIndex` and no `componentName`; nothing else falls back on the component name for lifecycle targets.
- Docs screenshot: new `lifecycle-hooks.png` (user-detail on `/users/1`).
