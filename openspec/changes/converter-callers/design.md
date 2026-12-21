## Context

Read on HEAD `388bff47`. Bytes: `build/hook.js` 254,360 of 260,000 (round 85 total about +5,600; this is the largest item), `hook-plugins.js` 16,707, pre-hook 3,714.

At HEAD:
- `src/hook/timeline.ts:444` `patchEvents` wraps `handleEvent` on binding prototypes reached through live bindings (`deps.protoOf(b, 'ListenerBinding')` or `methodOwner`), once (`wrapOnce`), gated by `gate.events`; added controllers are patched as they appear. "Flag-only cost when not recording" applies.
- v2 (`@aurelia/runtime-html` rc.2): `defineHiddenProp(proto, 'useConverter', evaluatorUseConverter)` on each binding class through the shared mixin; `astEvaluate` of a `ValueConverter` node calls `e.useConverter(name, 'toView' | 'fromView', value, args)` with `e` the binding.
- v1 (`aurelia-binding`): `ValueConverter.prototype.evaluate(scope, lookupFunctions)`; `scope.bindingContext` is the view-model (or a repeat item's context whose `overrideContext.parentOverrideContext` leads to it).
- The Sources pane reads the paused frame's `this` through `componentIdOf(target)` (`install.ts:1129`).
- Resources detail "Used in" reads `getResourceUsage` on demand.

## Verify first

1. Is `useConverter` an own property of each v2 binding class prototype (PropertyBinding, AttributeBinding, ContentBinding, InterpolationPartBinding, ListenerBinding, LetBinding, RefBinding), or of one shared prototype? `methodOwner(binding, 'useConverter')` on the fixture's bindings gives the answer; patch each distinct owner once.
2. Production build names: `useConverter` is a public method name and survives; check `ValueConverter` on v1 is reachable from a binding's AST without its class name (a node with `name`, `allArgs` and `evaluate`, or `sourceExpression.constructor` walked to a node whose `evaluate` reads `lookupFunctions.valueConverters`).
3. How does a converter call inside a `repeat` item resolve the component on v1 (`v1OwnerOf` in `reactivity.ts` does this walk)? Reuse it.
4. Can the Sources pane know it is paused inside a converter? The wrapper sets a module-level `current` call `{ binding, controller, name }` for the duration of the call (try/finally); the pane's paused read asks the hook for `current` when `this` is not a component. Check the paused read runs while the page is paused (it does for `componentIdOf`).

## Decisions

**D1 Patch.** On record start (and for controllers added while recording, as `patchEvents(added)`), wrap each distinct v2 `useConverter` owner and the v1 `ValueConverter.prototype.evaluate` once. The wrapper checks one flag (`gate.converters`, true while recording) and otherwise calls the original. No new Timeline layer: the flag follows recording itself.

**D2 Record.** While on: key = converter name; caller key = binding (v2, a `WeakMap` from binding to its entry) or component plus expression (v1). Entry: `componentId`, `componentName`, `expression` (unparsed once per entry), `target` (v2, `bindingTarget`), `mode`, `count` (no time of the last call: nothing shows it). Caps: 100 converters, 50 callers each (`more` counts each further caller once). Cleared on record start, like the buffer.

**D3 Read.** `getConverterCalls(name)` returns `{ recording, calls: Entry[], more }`, JSON-safe, sorted by count. The panel reads it when a value converter's detail opens and on the detail's Refresh, and once more when recording stops.

**D4 Resources UI.** In a value converter's detail, after Used in: section "Calls while recording", count slot = callers, rows "<component> · <expression> → <target> · ×N" with the component a link to Components, `fromView` rows say "from view" before the count. Section hidden when there are no calls. Header title: "Bindings that called <name> while the Timeline recorded." plus on v1 "Aurelia 1 does not pass the binding to a converter, so the target is not known.".

**D5 Sources pane.** Paused inside the wrapper's call (D1 `current`), the pane shows the calling component (not the last selection) and its toolbar note reads "Called by <component>", title "The page is paused in the value converter <name>, called by <expression> on <target> of <component>. Read only: edit values in the Aurelia panel or the Elements pane."; v1 leaves out "on <target>". Not recording: as today.

**D6 Cost.** Recording off: one boolean check per converter call. Recording on: one map lookup and a counter per call; the expression is unparsed only for a new caller.

## Noise pass (UX expert)

Resources: one section that appears only after recorded calls; no new column, button or badge on the list. Sources pane: the existing note changes its words while paused in a converter. Timeline: no new rows or chips.

## Not done

- A Timeline row per converter call (floods the Timeline; ASK USER 3).
- Binding behaviors: same mechanism (`bindBehavior`), not asked for; left for a later round.
- Aurelia 1 binding target: not reachable from `ValueConverter.evaluate`.
