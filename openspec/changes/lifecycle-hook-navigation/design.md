# Design

## Context

- `getLifecycleHooks(componentKey)` returns `{ version, hooks: [{ name, implemented, isAsync }] }` for Aurelia 1 and 2 from the controller's view-model.
- Function targets already go through `inspect(fn)` (`navigate(inspectSource(...))`) and through `sourceTextVia(...)` + `SourceLocator.findFunction` for the editor. `inspect()` lands on the workspace file when one is bound (`workspaces-interop.md` §2.3), so hooks need no site mapping.

## Decisions

**D1 Lookup.** `getLifecycleHookSource(componentKey, hook): Function | HookCallError`. `vm = findControllerByKey(key)?.viewModel`; if `vm` has an own function property `hook` (arrow field), return it; else walk `Object.getPrototypeOf` from the vm's prototype until `Object.prototype`, returning the first own function `hook`. Missing component `{ error: 'Component not found' }`; missing hook `{ error: 'Hook not implemented' }`. Only names in the section's hook list are accepted (no arbitrary property access). Uses only public API (`viewModel`), survives mangling.

**D2 Debug host.** `openLifecycleHook(id, hook)` = `navigate(inspectSource('getLifecycleHookSource', id, hook))`. `EditorTarget` gains `{ kind: 'lifecycle'; id: string; hook: string; componentName: string }`, resolved with `sourceTextVia('getLifecycleHookSource', id, hook)`. No name fallback for hooks (it would open line 1 of the class, which is not the hook); not found gives the item 2 not-found message.

**D3 Hook rows.** For `hook.implemented` rows: two icon buttons after the name, `{}` and `✎`, `aria-label` "Open <hook> in Sources" / "Open <hook> in editor", title "Open <name>.<hook>() in Sources" / "Open <name>.<hook>() in your editor" (or the editor's unavailable reason). Rows that are not implemented render no buttons. Results announce like the header (item 1 / open-in-editor copy); a failed Sources open shows "Could not open <hook> in Sources. Reload the page with DevTools open and try again." in the section (`role=alert`). Template: the row compares `hook.implemented` directly; no method reads view-model state.

**D4 Header.** Open in editor becomes an icon button (`✎`) right after Open in Sources: title "Open the component class in your editor (Alt+Shift+O)", `aria-label` "Open component class in editor", `aria-keyshortcuts="Alt+Shift+O"`, same availability rules (item 1 `hasType`, editor unavailable reason). The `⋯` menu keeps the item and shows shortcuts right-aligned: "Reveal in Elements  Alt+E", "Open in Sources  Alt+O", "Open in editor  Alt+Shift+O". The narrow layout menu (existing requirement) also lists it.

**D5 Shortcut.** Alt+Shift+O is matched by `event.code === 'KeyO'` with `altKey && shiftKey` (layout independent, as the existing Alt+O), only when focus is not in a text field, on both surfaces.

## Data flow

Inspector row -> debug host -> `inspectedWindow.eval('inspect(hook.getLifecycleHookSource(id, name))')` -> DevTools Sources (workspace or original). Editor: eval returns `Function.prototype.toString` text -> `SourceLocator.findFunction` -> map -> `EditorOpener` (effective root) -> editor URL.

## Contracts (architecture §4)

Hook method `getLifecycleHookSource(componentKey: string, hook: string): Function | HookCallError` (added to §4.1). No `types.ts` type beyond the local `EditorTarget` union member.

## Aurelia 1 vs 2

Both: the lookup reads `controller.viewModel`. On Aurelia 1, Open in editor needs the v1 bundle's map (the fixture has one). The header's v1 rule ("Not supported in Aurelia 1" for the class) is unchanged; hook rows work on v1 because they use the hook function, not the definition type.

## Performance

No extra page work until a click; one eval per click. Row rendering adds two buttons per implemented hook (typically 1 to 4).

## Risks

- Hooks defined through decorators or mixins on the instance at runtime: own-property check covers instance functions; functions built by `new Function` have no script text -> editor not-found message, Sources still works.
- Tab stops: two per implemented hook; acceptable for a short list, and the section is collapsed by default.

## Out of scope

Bindings, custom attribute hooks, text labels next to header icons, Copy as JSON move.
