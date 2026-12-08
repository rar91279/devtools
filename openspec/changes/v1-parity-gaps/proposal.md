## Why

A version-gate sweep after round 25 found Aurelia 1 gaps the guide never listed: a signal subscriber in Messaging has no owning component, so its row shows no `<owner>` and Select in Components (Alt+C) is disabled, and every v1 row is kind `text`; a containerless or shadow-DOM Aurelia 1 component shows those tags in Definition but not in Template; Definition shows "–" for Dependencies and Native <slot> although the Resources tab already reads a v1 component's own `<require>`d resources and aurelia-templating keeps a view's `<slot>`s; and the guide's Open in editor section still says the inspector action is unavailable on Aurelia 1.

Roadmap feature id: `v1-parity-gaps` (roadmap "Next: round 26", item 1). No backlog row. Dependencies: after `round-25-leftovers`.

## What Changes

- Messaging: Aurelia 1 signal subscribers carry their owning component (id and name) and their kind (`text`, `interp`, `vc`), through a binding-to-owner index for Aurelia 1 that shares the walk of the Resources tab's `scanV1`.
- Inspector Template section: "containerless" and shadow DOM tags on Aurelia 1, from `definitionInfo`.
- Inspector Definition on Aurelia 1: Dependencies from the element's own view resources (`<require>`), Native <slot> from the view's slots.
- Guide and Antora: the stale "Aurelia 1: … The inspector action is not available" sentence goes; the Definition row text loses its Aurelia 1 exception.

## v1 behaviour

This change is the Aurelia 1 half; the Aurelia 2 paths are unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `message-bus-inspection`: ADDED "Aurelia 1 signal listener owners".
- `component-inspector`: MODIFIED "Definition section on Aurelia 1 and missing fields"; ADDED "Aurelia 1 Template section tags".

## Impact

`src/hook/v1.ts` (new `v1BindingOwners`), `src/hook/resources.ts` (`scanV1` uses the shared walk, behaviour unchanged), `src/hook/messaging.ts` (`signalRow`, `readMessagingListeners`), `src/hook/template-snapshot.ts`, `src/hook/definition.ts`; unit tests; e2e on the Aurelia 1 fixture (no fixture change: `home-page` has the signals, `plain-note` is containerless, `shadow-card` uses shadow DOM, `service-scope` requires `local-tag`); `docs/user-guide.md`, `docs/antora/modules/ROOT/pages/components.adoc`, `messaging.adoc`, `aurelia-1.adoc`. No permission, dependency or pre-hook byte; no hook method added.
