## Why

Goes to stops at the template controller ("repeat · items"), so for the most common Aurelia pattern, a list rendered with `repeat.for` into child components, the Reactivity section cannot say where a value goes. The user guide states this as the section's limit ("only the component's own template bindings are followed downstream, not those inside its `repeat` and `if` views"). Comes from through repeat and `with` (slice A) shipped in round 21; this is slice B.

Roadmap feature id: `data-flow-into-views` (roadmap "Next: round 23", item 7; backlog #43, round 22 draft item 1). Dependencies: round 21 `data-flow-scopes` and `scope-chain` (`whereIs`, `viewsOf`, item notes), shipped.

## What Changes

- Goes to follows a binding whose target is a template controller (`repeat`, `with`, `if`/`else`, `switch`, `promise`, `portal`) into its rendered views: a binding in a view counts when its root name resolves (Aurelia's lookup order) to the value the controller carries (the repeat item or local, the `with` context) or to the owner's property itself.
- Identical hops across views are grouped into one (same component definition, target property and expression) with the note `in each of <n> items`; at most 200 views are read, then `and <n> more` (user decision 2026-12-07, default yes).
- The controller hop is shown as plain text (`repeat · user of users`, `with · selected`, `if · open`), and the view hops one indent step (12px) under it; nested controllers indent one more step each.
- User guide and Antora: the Goes to limit sentence goes; the Goes to text names the new hops.

## v1 behaviour

Aurelia 1 follows `repeat.for` and `with` views through their view slots, with the anchors from slice A; `if` on Aurelia 1 follows its single view. Works as on Aurelia 2 otherwise.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `reactivity-inspection`: ADDED "Downstream through template-controller views".
- `reactivity-section`: ADDED "Goes to into views".

## Impact

`src/hook/reactivity.ts`, `src/shared/types.ts` (`DataFlowHop.depth?: number`), `src/sidebar/components/inspector-view.ts|html` (Reactivity rows), the shared Reactivity styles, unit tests, `e2e/tests/reactivity.spec.ts` (and its v1 twin), user guide and Antora `components.adoc`. No permission, dependency or pre-hook byte.
