## Context

Audit file `audit-round-39.md`, change `audit2-hook-inspect`; HEAD `f2d320f2`. `component-extras.ts`: `extractComputedProperties` near 71-106 (getter read near 90, `getObserver` skip near 86). `src/hook/v1.ts`: `observersOn(controller, obj)` gives `$observers` (Aurelia 2) or `__observers__` (Aurelia 1). `install.ts`: devtools-closed handler near 477-501, `#computed` section read near 1016. `debug-values.ts`: `ROOTS_KEPT = 16`, `roots` map, `dropRoot`. `di.ts`: `getByName` near 23-32, `resolverInstance` near 39. `component-info.ts` near 68-125. Re-grep before editing.

Today getter-only Computed rows show their name only (spec "Computed setter rows show and edit their value"), yet the hook reads them; only getter-and-setter rows show the value it reads.

## Goals / Non-Goals

**Goals:**
- Selecting a component runs no getter the app did not already run.
- Every class accessor that is not a bindable appears in Computed, on both versions.
- Nothing the hook holds for DevTools outlives DevTools.
- Inspection never creates a service.

**Non-Goals:**
- Showing values on getter-only rows (a new feature; not asked).
- Changing Log changes, Pause when changes or Log to console (they already read on click).

## Decisions

D1 (audit 4, which getters stay eager). On selection the hook reads a getter-and-setter accessor only when Aurelia already runs it:
- an Aurelia 1 getter with declared dependencies (`@computedFrom`: `desc.get.dependencies`);
- an accessor the framework already observes (`observersOn(controller, viewModel)?.[name]` exists: the template or a watch already evaluates it);
- an Aurelia 2 `@observable` accessor (`desc.get.getObserver` on an Aurelia 2 controller): its getter returns the stored field.

Getter-only accessors are never read on selection (their rows show no value). Every other getter-and-setter accessor is listed without a value as a not-yet-read row: `{ name, hasGetter, hasSetter, pending: true }`, no `row`.

D2 (audit 4, row copy). Like Chrome DevTools' `(...)` for an accessor it has not invoked, a not-yet-read row shows `(…)` in the value column as a button with `aria-label` "Read <name>" and `title` "Read <name> (runs its getter)". Activating it calls a new hook call `readComputed(id, name)` through the debug host, which reads that one getter in the component's `#computed` root and returns the same entry an eager read gives (typed, editable row, or `[Error]`). The section replaces that one row; the other rows keep their state. A refresh of the section (selection change, Retry) lists the row as not-yet-read again unless D1 now makes it eager.

D3 (audit 5). The `getObserver` skip applies only when `controller.behavior` is set (Aurelia 1, where such accessors are bindables or `@observable` fields on the class). On Aurelia 2 an accessor with `getObserver` that is not a definition bindable is listed, eager by D1.

D4 (audit 11). `createDebugValues` returns `dropAllRoots()`, which drops every root through `dropRoot`. The devtools-closed handler calls it last, and every step of the handler runs in its own `try`/`catch` so one throw does not skip the rest.

D5 (audit 16). `getByName` returns `resolverInstance(resolver)` of the first matching key: an instance only when it already exists, else `undefined`, which every caller already treats as "not there". No caller needs a created service: messaging, the message log, the Timeline and the store look for services the app already uses, the router's `IRouter` and `IRouteContext` exist once routing ran.

D6 (audit 17). Before the DOM scan, `if (/^aui-\d+$/.test(componentKey)) return null;` in the shared lookup, so every section loader answers "not found" for a stale instance id without scanning. Definition-key lookups keep the scan.

## Risks / Trade-offs

- D1: a getter-and-setter accessor that the template does not use shows `(…)` until clicked; one click per row. Tests that expect eager setter-row values (unit and the Computed setter e2e) are updated to the fixture accessors' new state.
- D5: a lookup that used to succeed by creating the service now returns nothing until the app resolves it. That is the honest state; the Services tab already shows such services as not created.
- D6: a definition key that happens to look like `aui-N` is not scanned; definition keys are names, never `aui-N`.

## Results

Built 2026-12-14 in `8df32736` (Computed, audits 4 and 5), `ef42e68f` (close, audit 11), `efa902c6` (getByName, audit 16), `71f22844` (stale ids, audit 17) and `7d141f29` (docs, specs, screenshot).
- On both fixtures `user-card` shows `displayName` and `contact` as `(…)` rows (neither is used by the template); `initials` and `isAdmin` are getter-only names. The Computed screenshot shows `displayName` read and `contact` not yet read.
- After a write through a setter row read on request, the inspector reads that row again, so the edited value stays visible.
- D4: `dropAllRoots` forgets every stored debug value, also those read outside a root, which is a superset of dropping each root.
- D5: `getByName` uses the existing `existingInstance` (strategy 0, one alias, InstanceProvider) rather than bare `resolverInstance`, because an unresolved Aurelia 2 singleton keeps its class in `_state`. Test container doubles now set `_strategy: 0`.
- `hook.js` 235,427 bytes (round 38: 234,536; +891; bar 249,800). Pre-hook unchanged (3753 bytes).
