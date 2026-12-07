# Design

## Context

On Aurelia 2 the Timeline's `lifecycleWrapper` (`src/hook/timeline.ts`) wraps `Controller.prototype.activate`/`deactivate`, calls `deps.onError(error, controller)` on a throw or rejection and rethrows; `install.ts` turns that into `errors.record(error, 'lifecycle', { componentId, componentName: definition.name })`. The v1 branch of `ensurePatches` (run on configure and on every `onTreeChanged`, which install and `aurelia-composed` trigger) patches only history and the event bus. `componentName` (`src/hook/v1.ts`) reads `definition.name` or `behavior.elementName`. `V1_CONTROLLER_HOOKS` (`src/hook/vm-hooks.ts`) is `bind`, `attached`, `detached`, `unbind`; the profiler and the leak check wrap the same prototype with `createPatches`. The error log de-duplicates by error object, so an error recorded as `lifecycle` and later seen by `window` `error` stays one entry.

## Decisions

**D1 Wrap.** In the v1 branch of `ensurePatches`, while `deps.onError` is set and the wrap is not installed: the v1 root controller's `methodOwner(root, 'bind')` is the prototype; when all four `V1_CONTROLLER_HOOKS` are functions on it, each is wrapped once (`wrapOnce`), whatever Timeline layers are on, as on v2.

**D2 Record and rethrow.** The wrapper returns the original's result unchanged. On a throw, when `this.behavior?.elementName` is set (a custom element), it calls `deps.onError(error, this)` inside `try`, then rethrows the same error. Custom attributes are not recorded as `lifecycle` (as on v2).

**D3 Name.** `onError` in `install.ts` passes `componentName(controller)`, so v1 entries carry the element name and v2 entries are unchanged.

**D4 Fixture.** `components/failing-panel.js|html`: `attached() { throw new Error('Fixture attached failure'); }`, shown under `if.bind="showFailing"` (false at start, so the default tree is unchanged); the App Controls button "Throw in attached" (class `fail-attached-btn`) sets it true.

## Copy

No new extension text. Fixture only: "Throw in attached", "Fixture attached failure".

## Risks

Every v1 controller hook call pays one `try`; nothing else runs when nothing throws. A throw before the hook is injected stays a window error without a component, as on v2.
