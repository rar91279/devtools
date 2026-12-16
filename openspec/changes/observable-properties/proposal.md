## Why

User decision (2026-12-16): "@observable and @autoinject for Aurelia1 are key feature that hould be build, plan next round with both", after the older test note "Observable wird nicht angezeigt in properties -> Ansonsten vilt eigener Beriech wie für bindables" (an @observable is not shown under Properties; otherwise maybe its own section like Bindables). Roadmap "Next: round 54", order 2. Depends on `v1-autoinject` only for the order of edits to the v1 fixture's `profile-card.js` (same file).

Reading the code and the frameworks, not run yet:

- Aurelia 1 (`aurelia-binding` `observable`): with TypeScript or Babel legacy decorators the accessor is defined on the prototype (getter with `get.dependencies = ['_name']`, setter calling `<name>Changed`), and the value lives in a non-enumerable `_name` (declared on the prototype, redefined non-enumerable on the instance at each set). `Object.keys(viewModel)` (`src/hook/component-info.ts:350`) never sees it. `computedAccessors` (`src/hook/component-extras.ts:74`) skips only accessors with `get.getObserver` (v1 bindables), so a v1 `@observable` most likely shows under Internals › Computed, read eagerly through `get.dependencies`, not under Properties. Its comment ("an accessor with get.getObserver is a bindable or @observable field") is wrong for `@observable`. When a binding observes it, aurelia-binding replaces `get.dependencies` with a `ComputedExpression`, so a check on the array shape alone is not stable.
- Aurelia 2 (`@aurelia/runtime` `observable`): the field form (`@observable step = 1`, TC39 decorators) defines an enumerable accessor on the instance, so it is most likely already under Properties. The class form (`@observable('status')` on the class) defines it on the prototype with `get.getObserver`, and the spec requires it under Computed today ("Computed never lists a bindable").
- The user expects an `@observable` where its plain field would be: under Properties.

## What Changes

- An `@observable` (Aurelia 1, and Aurelia 2 class form) is listed under Properties under its public name, as a normal editable row, nearest class first, after the own fields, once. Writes already go through `setPropertyById`, which assigns `viewModel[name]` (or the observer's `setValue`), so the setter runs and `<name>Changed` is called. It is no longer listed under Computed. No separate section: the rows behave like properties and a section would add UI for no behaviour (the user offered it only as an alternative).
- Detection without running app code: Aurelia 1, a prototype accessor with getter and setter, a truthy `get.dependencies` and an own non-enumerable data property `_<name>` on the same prototype; Aurelia 2, a prototype accessor with setter and `get.getObserver` that is not a definition bindable.
- Fixtures: `profile-card` gets `@observable step` with `stepChanged` counting calls, on both fixtures (v1 in tsc output shape, v2 field form).

## Capabilities

### Modified Capabilities
- `component-inspector`: `@observable` accessors move from Computed to Properties.

## Impact

- `src/hook/v1.ts` (one exported helper next to `observersOn`), `src/hook/component-info.ts` (the v1 and v2 Properties lists), `src/hook/component-extras.ts` (`computedAccessors` skips them, comment fixed), unit tests (`tests/hook-computed-setters.spec.ts` and the component-info tests), both fixtures' `profile-card`, e2e in `aurelia1-devtools.spec.ts` and a v2 spec, user guide and Antora Components text.
- No `types.ts` change, no UI change, no new dependency, permission or manifest change; the pre-hook is not touched. v1 behaviour: fixed (shown under Properties and editable). v2 behaviour: class-form `@observable` moves from Computed to Properties; the field form stays where it is.
- `e2e/fixtures/aurelia-app/package.json` is not touched; the v2 fixture change is in `src/components/profile-card.ts` only (`observable` is exported by `aurelia`, already a dependency).
