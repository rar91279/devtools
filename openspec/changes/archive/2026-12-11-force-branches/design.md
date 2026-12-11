# Design

## Context

HEAD `f854b500` (names binding, lines as read on `25bbcee5`). Aurelia 2 `If`, `Switch` and `PromiseTemplateController` (`@aurelia/runtime-html` in the v2 fixture, `index.dev.mjs`: `If` :8455, `Switch` :9715, `PromiseTemplateController` :10055) each keep the bound value in `value` and react in `valueChanged`. Aurelia 1's `If` uses `condition` and `conditionChanged` (aurelia-templating-resources, line unverified). The tree lists template controllers (`kind: 'template-controller'`, `tree.ts` `v1KindOf`; v2 through `isTemplateController`). The hook's DevTools-closed handler is `install.ts:449-460`. The v2 fixture's `?branches` page has a `switch` and a `promise` (`app.html:127-140`); the v1 fixture has `if.bind` blocks (`app.html:36-37`, :65).

## Decisions

**D1 Modules.** New `src/hook/force-branches.ts` (Aurelia 2) and `src/hook/v1-force.ts` (Aurelia 1 `If.condition`), wired in `install.ts` next to the other inspector writers. Hook methods `forceBranch(id, choice)` and `restoreBranch(id)`; the component info of a template controller carries `force: { kind: 'if' | 'switch' | 'promise', choices, forced }`.

**D2 What is forced.** A `WeakMap<controller, true>` records the forced controllers; it holds no strong reference, so a removed forced controller drops out on its own and the leak check is unaffected. The close handler walks a `Set` of `WeakRef`s registered with the map (the map cannot be iterated); a dead ref needs nothing.

**D3 Force.** Set `viewModel.value` (Aurelia 2) or `viewModel.condition` (Aurelia 1); the setters run `valueChanged`/`conditionChanged`. `promise`: Pending sets a never-settling promise; Resolved sets `Promise.resolve(undefined)`; Rejected sets a promise rejected with `Error("Forced by Aurelia DevTools")` that has a no-op `catch` attached first, so the page's `unhandledrejection` never sees it. `switch`: the choice is an index into the case list (D5). Each write runs inside `try` and rethrows the page's error unchanged.

**D4 Restore.** Re-run the controller's own `value` (or `condition`) binding so it reads the source now, never a stored copy. Candidates: Aurelia 2 `PropertyBinding.handleChange()` (or `updateTarget(ast.evaluate(...))`), Aurelia 1 `Binding.updateTarget(sourceExpression.evaluate(source, lookupFunctions))`. The first task picks the public path on both versions and records it here. Restore removes the controller from the forced set.

**D5 Switch cases.** The case values come from the `Case` controllers' `value` in the rendered and cached views of the switch. A primitive shows as itself; any other value shows its one-line preview and the picker keeps its index. A `default-case` is listed as "default".

**D6 Lifetime.** Forced controllers are restored in the DevTools-closed handler. Nothing persists across a reload (the page starts fresh). Recorded default (user 2026-12-11): `if` on both versions, `switch` and `promise` on Aurelia 2, a forced rejection uses `Error("Forced by Aurelia DevTools")`, everything forced is restored when DevTools closes.

**D7 Panel.** `inspector-view.ts|html` gains a template-controller section with the Force line: a segmented group of buttons for `if` and `promise`, a select for `switch`, and **Restore** at the right end of the row (enabled only while forced). Getters for the choices and the forced state (no method calls in the template). `sidebar-debug-host.ts` gains `forceBranch(id, choice)` and `restoreBranch(id)`. The tree row shows a "forced" badge (title "Branch forced by Aurelia DevTools; Restore in the inspector") while forced. Plain words, one 12px indent step, tokens only.

**D8 Docs.** A "Force a branch" part under Components in the guide and the Antora components page, with one screenshot of the Force line.

## Risks / Trade-offs

- [Writes into app state] Restore through the binding is the safety net; the close handler restores everything.
- [A page whose controller throws in `valueChanged`] The error is rethrown unchanged and the controller stays in the forced set so Restore can still run.
- [Restore path differs between versions] D4's first task picks it per version with a unit test each.
- [A forced, removed controller in a leak check] D2's weak record holds nothing; a unit test checks it is not read in the second trip (round 32 guard).

## Results

**Restore path.** Aurelia 2: `PropertyBinding.handleChange()`, which re-evaluates the AST against the binding's scope, reconnects its observation and calls `updateTarget`. Aurelia 1: `Binding.call('Binding:source')`, which does the same. The binding is found with `parentBinding` (reactivity), the lookup the inspector already uses for binding modes.

**Holding the force.** Setting the value alone is undone by the app's next write through the binding, so while forced the binding's own `updateTarget` is replaced on the instance by a no-op; the binding keeps evaluating and observing. Restore puts back what was there (an own `updateTarget` a binding behaviour such as `throttle` set, else the prototype's) and then re-runs the binding. A unit test checks a source change while forced and Restore afterwards (`tests/hook-force-branches.spec.ts`).

**Deviations.**
- D1: one module, `src/hook/force-branches.ts`, covers both versions; the Aurelia 1 part is `condition` in place of `value` and `call('Binding:source')` in place of `handleChange()`, too small for its own file.
- D2: the record is a `Set` of instance ids, not a `WeakMap` plus `WeakRef`s. The saved state sits on the binding under `Symbol.for('au-devtools:forced-branch')`, and the close handler resolves ids through `getStoredController`, which already returns nothing for an id a leak check holds out. No new `.deref()` site.
- A controller whose value comes from a plain attribute (`if="true"`) has no binding; forcing it is refused with a message, since Restore could not read anything.
- The tree badge: a force whose views do not change (Show on a shown `if`) brings no tree change, so `forceBranch` and `restoreBranch` emit an empty `tree-changed` to make the Components tab read the tree again.
- Elements pane: a template controller has no element of its own; the pane shows the Force line when the comment Aurelia leaves in its place is selected (`<!--au-end-->` on Aurelia 2, `<!--anchor-->` on Aurelia 1). The spec scenario says so.

**Measurements** (`HOOK_MEASURE=1`, medians of 7; before = hook of `5f3360ab`, after = `1fc73fad`):

| | before | after |
| --- | --- | --- |
| hook.js bytes | 229,862 | 232,642 |
| Aurelia 2 install / heap after install | 19.3 ms / 4.85 MB | 19.8 ms / 4.86 MB |
| Aurelia 1 install / heap after install | 20.1 ms / 4.32 MB | 20.4 ms / 4.33 MB |
| Aurelia 2 500 clicks idle / Timeline / Profiler | 4.6 / 7.9 / 4.7 ms | 5.0 / 7.5 / 4.8 ms |
| Aurelia 1 500 clicks idle / Timeline / Profiler | 2.8 / 6.4 / 3.2 ms | 2.9 / 6.2 / 3.2 ms |

All within noise; forcing adds no work to any recording path. The pre-hook is unchanged (3.75 kB).
