## Why

Angular DevTools (signal graph) and Vue DevTools v9 (reactivity graph) show how state flows through computed values; AureliaDevTools has the Reactivity list "with no graph" (market research 2026-12-21, sections 2-3, recommendation 4: "if the data allows it; check first").

Checked at HEAD (`buildDataFlow`, `reactivity.ts:574`): the data already links a property to the getters that read it ("Reacts here: get doubled", from the getter observer's `obs` on v2 and `@computedFrom` on v1) and a property to the bindings that read it ("Goes to"). On Aurelia 2 an observed getter already has its own row, because the runtime replaces it with a get/set accessor, so `isPlainProperty` passes; it reads "doubled property" (reactivity.png) and has no "Comes from". On Aurelia 1 a getter is get-only and has no row. So the edges exist, but the getter node is mislabelled on v2, missing on v1, and the "get doubled" entry opens Sources instead of going to that node.

A separate graph view would add a second picture of the same rows (noise rule) and a layout component; the list already is a tree per property. The smallest change that makes the dependency path walkable: getter rows say "getter", list the properties they read under "Comes from", and "get <name>" in Reacts here goes to that row.

## What Changes

- A chain for a getter carries `getter: true` and `reads` (the own properties it reads, from the existing getter observer on v2, `@computedFrom` on v1). No getter runs, no observer is created.
- Aurelia 1 getters that a binding reads get a row like v2's.
- The row says "getter" instead of "property"; "Comes from" lists "reads value" hops that go to that property's row.
- "get doubled" in Reacts here goes to the getter's row when the list has one (title "Show the doubled row"); without a row it opens Sources as today.

## Capabilities

### Modified Capabilities
- `reactivity-inspection`: getter chains with `getter` and `reads`.
- `reactivity-section`: getter rows and in-section links.

## Impact

`src/hook/reactivity.ts`, `src/shared/types.ts`, `src/sidebar/components/inspector-view.*` (Reactivity rendering), unit specs, e2e on both fixtures, docs (Reactivity in the user guide and `components.adoc`). Hook about +350 bytes, only while Reactivity is expanded. Aurelia 1 and 2.
