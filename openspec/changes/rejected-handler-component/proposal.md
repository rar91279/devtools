## Why

Feature R101/10 (group 3, S). Depends on R101/1 (bytes).

An error thrown at once in an event handler names its component. When an `async` handler fails later, the row has none.

## What Changes

- A rejected promise that a handler returned names the component whose template holds the handler, in Problems, in the Timeline and for agents.
- The app sees no difference: its `unhandledrejection` still comes, and nothing is caught.

**Aurelia 1:** the same, by another way to the promise.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `error-recording`: An error of a handler names its component

## Impact

- `src/hook/timeline.ts`, `src/hook/errors.ts`, `src/hook/install.ts`
- Bytes, measured in a scratch build: `hook.js` +408
