## Context

`bindingsOf`, `eachViewBinding`, `hopsIn`, `downstream` and `extractTemplateBindings` read `controller.view.bindings` and `.controllers`. `v1WithSlots(view, owner)` in `tree.ts` already gives the view with the shown content of its slots.

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

## Verify first

1. Reproduce with a slot whose content holds a text, an attribute and a `click.trigger`, with the real templating or the shapes of `tests/hook-v1-slots.spec.ts`.
2. The prototype broke three cases of `tests/hook-data-flow.spec.ts` on Aurelia 1: `v1WithSlots` gives nothing for a view without a list of controllers. Keep such a view: its bindings must stay.
3. The ids `binding-<n>`: the same order for the snapshot, the marked rows and "Its bindings", with the slot content last, so that ids of today stay.
4. A filled slot, a slot inside an `if` or `repeat`, a slot in a slot, and a routed view.
5. `getCustomElementInfo` and the other callers of "Its bindings", and the code texts in `sidebar-debug-host.ts`: test the caller, not only the function.
6. That the list of children is still read once per build (`reactivity-inspection`, "Aurelia 1 child controllers read once per build").
7. The marks for unobserved state and the dirty check follow the same list.

## Decisions

- One helper for the own bindings of an Aurelia 1 component, used by both files.
- No word says that a row comes from a slot; it is the component's own template.

## Risks

- More rows in the Template section of a component with a large default content; the list is folded and searched as before.
