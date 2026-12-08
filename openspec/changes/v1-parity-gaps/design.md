# Design

## Context

HEAD `b44a013` (names binding, lines not).

- `messaging.ts` `signalRow` returns `{ label: String(binding.sourceExpression), kind: 'text' }` for an aurelia-binding binding and stops; owners are found only for Aurelia 2 (`deps.owners.index(roots)` with v2 roots in `readMessagingListeners`). `messaging-tab.ts` shows `<owner>` and enables Select in Components when `ownerId` is set (no panel change needed).
- `resources.ts` `scanV1` walks `walkV1Controllers` and assigns each view's `bindings` and each child's `boundProperties` bindings to the element whose template holds them (`inner` map, `view.controller`), for "Used in".
- `template-snapshot.ts` fills `hasSlots`, `shadowMode`, `isContainerless` only when `version === 2`.
- `definition.ts` `definitionInfo` on Aurelia 1 returns `hasSlots: null`, `dependencies: null`; the panel shows "–" for null.
- aurelia-templating: a v1 `View` keeps `slots` (name to slot) when its template has `<slot>`; `controller.view.resources` is the element's own `ViewResources` when it `<require>`s something, else the global ones (`scanV1` already compares with `record.aurelia.resources`).

## Decisions

**D1 One v1 owner walk.** `v1.ts` gains `v1BindingOwners(root): Map<object, Controller>` built from the walk `scanV1` uses: each view binding, each part binding of an interpolation binding, and each `boundProperties` binding of a child maps to the element controller whose template holds it. `scanV1` keeps its own counting but takes binding owners from the same walk (one function yields `{ binding, owner }`; both callers consume it), so Resources "Used in" stays as it is (its tests unchanged). Built per `readMessagingListeners` call for the Aurelia 1 records only, dropped after it (pull on selection only, nothing kept).

**D2 v1 signal rows.** `signalRow` for a binding with `sourceExpression`: kind `vc` when the expression (or one under a binding behaviour) is a `ValueConverter` node (`instanceof`-free: `expression.constructor.name === 'ValueConverter'` or the node has `name` and `allArgs` and an `expression`, checked on the fixture in 1.1); `interp` when the binding is a part of an interpolation (a `ChildInterpolationBinding`, or the owner index found it as a part); else `text`. The owner comes from the D1 index: `ownerId` through `getInstanceId`, `ownerName` from `behavior.elementName`. A binding the index does not hold (its view is no longer rendered) keeps its label and kind and has no owner. Labels stay `String(sourceExpression)`.

**D3 Template tags.** `template-snapshot.ts` takes `isContainerless`, `shadowMode` and `hasSlots` from `definitionInfo(controller)` on both versions (one source); on Aurelia 2 the values are the same as today.

**D4 Definition on Aurelia 1.** `hasSlots` for an element: `Object.keys(controller.view?.slots ?? {}).length > 0`. `dependencies` for an element: when `controller.view?.resources` exists and is not the app's global resources, the names of its own `elements`, `attributes`, `valueConverters` and `bindingBehaviors` (as the Resources tab's "local to" rows), else `[]`. The global resources reach `definitionInfo` through an optional second argument (`install.ts` passes the record's `aurelia.resources`); without it `dependencies` stays null. Attributes keep null for both.

**D5 Guide.** Remove "Aurelia 1: Messaging subscribers and the Timeline. The inspector action is not available, like Open in Sources." from Open in editor; Definition row: drop "Aurelia 1 shows Name, Containerless and Shadow DOM"; Messaging Subscribers: no Aurelia 1 exception. Antora `components.adoc`, `messaging.adoc` and `aurelia-1.adoc` in the same commit group.

## ASK USER (recorded default)

- An Aurelia 1 signal subscriber belongs to the component whose template holds the binding (a binding into a child's bindable belongs to the template around the child, as in Resources "Used in"). Default: yes (user, 2026-12-08).

## Measurement

Not a recording path (pull on selection only). The owner index on the v1 fixture with its stress list on is asserted under 50 ms (the Resources budget, R24) in the e2e.

## Risks

- The v1 interpolation part and value-converter node shapes are verified against the fixture's aurelia-binding in task 1.1 before D2 is written.
- `plain-note`'s Definition changes from "–" to "No" (Native <slot>) and "0" (Dependencies); the MODIFIED requirement says so.

## Result (implementation)

- Baseline (1.1, read from the fixture's aurelia-templating-binding 1.x and aurelia-binding): a one-part interpolation such as `${tick() & signal:'refresh'}` or `title="t ${msg & signal:'refresh'}"` is a `ChildInterpolationBinding` on its own target with `left`, `right` and `targetProperty` (`textContent` for text, else the attribute); a longer interpolation is an `InterpolationBinding` whose parts are `ChildInterpolationBinding`s with `parent` set to it. The signal behaviour puts the part (or the one-part binding) into `signals[name]`. A value converter is a `ValueConverter` node with `expression`, `name`, `args` and `allArgs`, wrapped in the `BindingBehavior` node of `& signal`.
- D2 as built: kind `vc` when `forEachResourceUse` (the Resources walk, minification-safe) finds a value converter in the expression; `interp` for a part with `parent` or a one-part binding whose target property is not `textContent`; else `text`. The owner lookup uses `binding.parent ?? binding`, so the index holds only the view's own bindings.
- D1 as built: `walkV1Owned(roots)` in `v1.ts` yields each controller with the element around it and its `[binding, owner]` pairs; `scanV1` and `v1BindingOwners` both consume it.
- D4 changed: aurelia-templating gives every view its own `ViewResources` whose `parent` is the global one, so `definitionInfo` tells them apart by `resources.parent` and `install.ts` passes nothing. The component itself (in a routed or root view's resources) is left out.
- D3 addition: `shadow-card` has no bindings on Aurelia 1, so the Template section was hidden; it now also shows when the snapshot has a tag (`showTemplate` includes `hasTemplateMeta`), on both versions.
- Measurement: the Aurelia 1 fixture has no stress list, so the e2e times `getMessagingListeners(0, 'signal', 'refresh')` on the normal page: median 0.1 ms (budget 50 ms).
- D4 `hasSlots` changed after the review: `view.slots` holds only the slots Aurelia 1 emulates for light DOM elements (the `<slot>` becomes an `au-shadow-slot` anchor), so `hasSlots` reads `controller.view.viewFactory.template.querySelector('slot')` (`fbb8770`); the fixture's `shadow-card` holds a `<slot>` for the Yes case.
