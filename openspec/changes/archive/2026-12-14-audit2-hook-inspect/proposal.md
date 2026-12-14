## Why

The second read-only audit (2026-12-14, `audit-round-39.md`, change `audit2-hook-inspect`) found five defects in how the hook inspects a component:
- Audit 4: `extractComputedProperties` (`src/hook/component-extras.ts`) calls every prototype getter on every selection, also while following `$0`. A getter with side effects (a fetch, a lazily created service) runs just because the component was selected. Getter-only rows never show the value it reads.
- Audit 5 (round 37 regression): the `getObserver` skip added for Aurelia 1 bindables also hides an Aurelia 2 class-level `@observable('status')` (a prototype accessor with `get.getObserver` and no own key), so the property is shown nowhere.
- Audit 11: the devtools-closed handler in `src/hook/install.ts` never drops the debug-value roots (`debug-values.ts` keeps up to 16 roots that hold view-models), and its steps run unguarded, so one throw skips the rest.
- Audit 16: `getByName` (`src/hook/di.ts`) ends in `container.get()`, which creates a registered service that nothing has resolved yet (callers: messaging, message log, Timeline, router, store, component extras). `leaks.ts` and `di-snapshot.ts` already use the non-creating `resolverInstance`.
- Audit 17: a stale `aui-N` id falls back to a full `querySelectorAll('*')` scan in `src/hook/component-info.ts`, which can never match an instance id; about eight section loaders each run it.

Roadmap feature id: `audit2-hook-inspect` (roadmap "Next: round 39", item 3). Dependencies: none.

## What Changes

- Computed reads a getter on selection only when Aurelia already runs it; other getter-and-setter rows show `(…)` and read on click; getter-only rows are never read.
- The Aurelia 1 `getObserver` skip applies only to Aurelia 1 controllers; an Aurelia 2 class-level `@observable` shows in Computed.
- DevTools close drops every debug-value root; each close step runs on its own.
- `getByName` returns only instances that already exist.
- A stale `aui-N` id answers "not found" without scanning the DOM.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: Computed reads only getters Aurelia runs; Aurelia 2 class-level observables; debug values freed on close; stale ids skip the scan.
- `service-registry-inspection`: named lookups never create services.

## Impact

`src/hook/component-extras.ts`, `src/hook/install.ts` (close handler, a new `readComputed` hook call), `src/hook/debug-values.ts`, `src/hook/di.ts`, `src/hook/component-info.ts`, `src/sidebar/sidebar-debug-host.ts` (one call), `src/sidebar/components/inspector-view.ts|html` (the `(…)` row), `src/shared/types.ts` if `ComputedPropertyInfo` lives there; tests `tests/hook-computed-setters.spec.ts`, `tests/hook-devtools-closed.spec.ts`, DI and component-info specs, inspector-view specs. `docs/user-guide.md`, the Antora Components page and, if the Computed image shows a `(…)` row, its screenshot. `hook.js` under its bar; no pre-hook, manifest, permission or dependency change.
