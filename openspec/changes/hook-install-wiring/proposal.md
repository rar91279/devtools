## Why

After items 1 and 2, `src/hook/install.ts` still mixes three things: the component info readers the Elements pane and the tree call on every selection (controller info, override context, the view and node lookups, property watchers), the wiring of the page's `au-started` / `aurelia-composed` events (ten `listen` calls in five places, one of them the 190-character Aurelia 1 one-liner of review nit 5), and two hook methods nothing calls. `getAppRecords(window, pre)` is written out 21 times although `appRecords` exists. This change moves the component info readers out, puts the app events behind one dispatcher, uses `appRecords` everywhere and deletes the dead methods, so `install.ts` is left with what its name says: creating the modules and wiring them into the hook API.

Roadmap feature id: `hook-install-wiring` (roadmap "Next: round 20", item 3; architecture §26 R20-3; `backlog.md` "round-16 candidates" 2 and 6 (nit 5); `code-review-rounds-13-14.md` cleanup 1, nit 5).
Dependencies: `hook-value-modules`, `hook-snapshot-modules` (same file).

## What Changes

- New `src/hook/component-info.ts`: controller info (`extractControllerInfo`, `annotateBindingModes`, `extractControllerInfoCore`, `detectControllerVersion`, `findControllerByKey`), override context (`resolveOverrideContextFromNode`, `overrideContextOf`, `extractOverrideContext`) and the view and node lookups (`findOwningViewOfNode`, `attachedOwner`, `nodeIsImmediateChildOfView`, `findSiblingRepeaterView`, `findImmediateControllerOwningView`, `findComposingView`, `getDomPath`, `createNodeId`), unchanged.
- New `src/hook/property-watchers.ts`: `serializePropertyValue`, `attachPropertyWatchers`, `detachPropertyWatchers`, unchanged.
- One app-event dispatcher in `install.ts`: `onAppEvent(handler, types)` registers each of `au-started` and `aurelia-composed` once on `document` (capture, through `listen`) and calls the handlers in today's registration order. Each handler runs inside its own `try`, so a throw in one no longer skips the others or reaches the page (listed fix, below). The Aurelia 1 composed adoption becomes a named handler (nit 5).
- `appRecords()` is declared before the `create*` calls and replaces every `getAppRecords(window, pre)`.
- Dead code removed: the hook methods `detachAllPropertyWatchers` (no caller) and `findElementByComponentInfo` (no product caller; `component-source-navigation` already requires its reveal path removed) and its unit test case.
- Listed fix (not behaviour-neutral, on our own error path only): before, a throw in one of our app-event handlers was an uncaught error inside the page's `au-started` / `aurelia-composed` dispatch and reached the page's `window` error handlers. Now each handler's throw is caught and dropped and the next handler still runs, as every other hook entry point does (§21 M1).
- No visible text change, no type change.

Aurelia 1: works as before (the composed handlers run in the same order).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. The two removed hook methods have no spec (`component-source-navigation` already requires the `findElementByComponentInfo` reveal path gone); the dispatcher's catch follows the existing hook-safety rule. `.openspec.yaml` sets `skip_specs: true`.

## Impact

`src/hook/install.ts` (to at most 1400 lines), new `src/hook/component-info.ts`, `src/hook/property-watchers.ts`; `tests/hook-instance-registry.spec.ts` (the `findElementByComponentInfo` case removed), new `tests/hook-app-events.spec.ts`. Architecture §4.1 hook method list loses the two methods. No user guide change.
