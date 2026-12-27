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
Bytes (production build):

| File | Before | After | Left |
|---|---|---|---|
| hook.js | 256,519 | 257,301 | 2,699 |
| hook-plugins.js | 19,760 | 19,776 | 224 |
| hook-agents.js | 29,902 | 29,902 | 98 |
| prehook.js | 3,714 | 3,714 | 382 |

Verify first. Both real dialog plugins of the fixtures ran in a throwaway script in happy-dom; no browser was started.
- Picked id without a row: the tab reads the tree once more, then says that the component is gone and keeps the old selection. That second read now finds the dialog.
- Aurelia 1: the dialog's controller has no element container. Its host is the first element it renders (`ux-dialog`), its rectangle spans its nodes. Inside `ux-dialog` the picker names `ux-dialog-body`, which is a row below the dialog.
- Two dialogs, one in a `settings.host` outside the app, a containerless dialog, and closing them in another order: each is listed once and leaves with its dialog. A dialog opened from a dialog is one more entry of the same service, so it stands beside the first.
- Leaks: the hook holds dialogs only by id and WeakRef. The observer of a dialog host goes at the tree change after closing.
- Other walks: `walkControllers` is unchanged, so services, profiler, pending activations and binding owners see dialogs as little as before. `walkV1Controllers` lists them only for the tree, the observer and `walkAll`. On Aurelia 2 `walkRendered` (Resources usage, unknown elements) and the component count of Memory include them, and the binding patches get the controllers an opened dialog adds, as they get any added component.

Findings:
- The service lists a dialog only after it has loaded and its transition is over, which changes no node. After a change of the body's children the ids are therefore read again after 0.3, 0.9, 2.7 and 8.1 s, only in an app with a dialog service.
- "Hidden values of every scope around the repeat" would leave out every text of an app whose root holds a `sessionService`. An instance of a class under a hidden name does not leave the texts out around the repeat; the hidden values in it are compared. A plain object under a hidden name, and more than 100 hidden values, still leave the texts out.

`TREE_BENCH` without a dialog service, 5,000 components: 37.9 ms before, 37.9 and 43.1 ms after (two runs); 1,000 components 4.1 ms after.

Left out: a dialog whose `settings.host` is neither the body nor inside the app is listed with the next tree read, not at once. Dialogs of a child dialog service (`DialogService.child`) are not found, in Plugins neither. Unknown elements inside an Aurelia 1 dialog are not reported.
