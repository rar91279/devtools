## Why

"Why isn't my view updating?" is the most common Aurelia help topic (market research 2026-12-21, section 4: Discourse 264, 1229, 3088, 4891, 6517, 6583) and R5 (aurelia #681, the maintainers' dirty-checking diagnostics RFC). The usual causes: a field no binding, `@observable` or watcher observes (it is read only inside a method called from the template, or set after the view bound), and a getter Aurelia can only poll (Aurelia 1 without `@computedFrom`, Aurelia 2 when the getter is not configurable). AureliaDevTools shows what did update, not what cannot.

At HEAD the hook already knows the first half: `property-watch.ts` `annotate` sets `watchable` and `watchReason` ("<name> is not observed yet. …") on every depth-0 Bindables, Properties and Computed row from the observers the framework already made (`$observers` on v2, `__observers__` on v1). No UI reads `watchReason` (grep: only `src/shared/types.ts`). Dirty checking is not read at all.

## What Changes

- Properties, Bindables and Computed rows whose property has no observer get a quiet mark on the name (dotted underline, no new word) and a title that says why the view will not follow it and what to do.
- A getter that Aurelia polls gets the same mark with a dirty-check title: Aurelia 1 lists it in `DirtyChecker.tracked`; Aurelia 2 in `IDirtyChecker.tracked`. The title names the fix (`@computedFrom(...)` on v1; a configurable getter or `@computed` on v2).
- The Reactivity section marks a row's name the same way when its property is not observed or dirty-checked.
- Nothing creates an observer to find out; the hook reads only observers and the dirty checker's list that already exist.

## Capabilities

### Modified Capabilities
- `component-inspector`: not-observed and dirty-checked marks on property rows.
- `reactivity-section`: the same marks on chain rows.

## Impact

`src/hook/property-watch.ts` (dirty-check flag next to `watchable`), `src/hook/reactivity.ts` (flags on chains), `src/shared/types.ts`, `src/sidebar/components/property-list.*`, `src/sidebar/components/inspector-view.*`, `src/sidebar/styles/*.css`, unit specs, e2e on both fixtures, docs (user guide Inspector and Reactivity, Antora `components.adoc`), a v2 fixture getter that is not configurable. Hook about +400 bytes, read only when a component is shown (no page-wide or always-on cost). Aurelia 1 and 2.
