## Context
Checked in the sources of both dialog plugins. Aurelia 2: `service.controllers[n].controller` is a root controller without a parent, in a host that is appended to `document.body` or to `settings.host`, so neither the walk from the app root nor the DOM scan below the app host meets it. Aurelia 1: `controllers[n].controller` is the composed controller. `scanLate` in `tree.ts` is the one place all three Aurelia 2 walks share. The tree observer watches the app host only, so an opened dialog brings no tree change. Prototype: 550 bytes for both versions, 124 for the item texts.

The gap: `hides` looks at the repeated item and at the component, not at the property of the parent that `label.bind="password"` reads.

## Verify first
- How the Components tab reacts today when the picker answers an id the tree does not have; with the row in the tree the pick must select it.
- Aurelia 1: does the row under `ux-dialog-container` have the right host and rectangle, and which component does the picker name inside `ux-dialog`?
- Two dialogs at once, and a dialog opened from a dialog.
- Check for leaks and Memory: a closed dialog must not count as kept because the tree listed it.
- The other callers of `walkControllers` (updates, Timeline events, profiler): say which of them see dialogs now, and do not widen them here.

## Decisions
- The dialog service is looked up once per walk, never per component: on Aurelia 1 the app records scan the document.
- The observer watches `document.body` for direct children only, and the dialog hosts in full.
- The parent row is the root of the app that owns the service. No own group.
- The link in Plugins is found in the panel: the n-th row of the table is the n-th dialog row of the tree. That needs no hook bytes. Without a tree row the name stays text.
- Hidden values come from every scope the template around the repeat can read, by the existing rules of `secretsIn`; the items of those scopes count as components, so services are not entered.
- The Hide values gap is built here, before points 6 and 11, because it closes a leak of a secret and costs 124 bytes. If the room runs short, point 11 gives way.

## Risks
- The large tree read is measured (`TREE_MEASURE`). With no dialog open it must not be slower beyond noise.
- An app without the dialog plugin must not pay for the observer on the body more than one callback per direct child.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
