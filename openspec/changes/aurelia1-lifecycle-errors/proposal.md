## Why

On Aurelia 1 a throw in a component's `bind`, `attached`, `detached` or `unbind` shows only as a window error without a component, or nowhere when a promise swallows it; on Aurelia 2 the same throw is an Errors row naming the component and counts in the inspector. Aurelia 1 parity part 1 (architecture §22 R16-5).

Roadmap feature id: `aurelia1-lifecycle-errors` (roadmap "Next: round 18", item 4; architecture §24 R18-4).
Dependencies: round 16 `aurelia1-lookups-and-download` (`V1_CONTROLLER_HOOKS`).

## What Changes

- The hook wraps the four v1 `Controller.prototype` hooks once, whatever Timeline layers are on, records a throw from a custom element as a `lifecycle` error with the component, and rethrows the same error.
- v1 error entries carry the element name.
- The v1 fixture gets `failing-panel` behind the button "Throw in attached".

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `error-recording`: ADDED "Aurelia 1 lifecycle errors".

## Impact

`src/hook/timeline.ts` (v1 branch of `ensurePatches`), `src/hook/install.ts` (`onError` uses `componentName`), `e2e/fixtures/aurelia1-app/src/components/failing-panel.*`, `app.html|js`, unit tests, `e2e/tests/aurelia1-devtools.spec.ts`. User guide "Errors", "Aurelia 1 limitations"; Antora `timeline.adoc`, `aurelia-1.adoc`.
