## Why

The second read-only audit (2026-12-14, `audit-round-39.md`, change `audit2-hook-values`) found four defects in how the page hook copies and classifies page values:
- Audit 2 (MUST): `sanitizeForTransport` (`src/hook/sanitize.ts`) tracks only ancestors (`seen.delete` on exit), so a shared, non-circular graph (depth 5, 30 keys, 50 items per level) is copied once per path: exponential work, run synchronously inside the app's `publish()` by the Timeline Event bus layer (`timeline.ts`), the message log (`message-log.ts`, twice per publish), the watch subscriber (`watch.ts`) and the store copy fallback (`store.ts`).
- Audit 3: `sanitizeForTransport` returns symbols and BigInts unchanged and Maps and Sets as `{}`. A symbol makes `postMessage` throw `DataCloneError` in the stream flush (`stream.ts`): the batch is lost and the queue is not rescheduled. A BigInt makes `JSON.stringify` throw in the store copy during `attach` (after `attached.add`, before the middleware), so that store never records; `plugins.ts` has the same `JSON.stringify` gap; `serializePropertyValue` shares the gap.
- Audit 8: `isBindingLike` (`src/hook/expression.ts`) counts any `{ from, to }` object, and any instance of a class whose name contains "binding", as a binding, so such app objects show binding details instead of their properties.
- Audit 15: `getControllerBindings` (`src/hook/template-snapshot.ts`) reads `controller.view.bindings` (Aurelia 1 only) and `viewModel.view` / `viewModel.$view`, which can run an app getter; Aurelia 2 template rows get no expression hint.

Roadmap feature id: `audit2-hook-values` (roadmap "Next: round 39", item 2). Dependencies: none.

## What Changes

- One copy budget per `sanitizeForTransport` call; past it, objects become `[Too large]`.
- Symbols and BigInts are copied as text; Maps and Sets as capped entries.
- The stream flush always drains and reschedules, and counts a batch it could not post as dropped.
- A store attach that throws leaves no half-attached store; plugin content copies use the sanitize fallback.
- `isBindingLike` needs a real binding or instruction shape.
- Aurelia 2 template hints read `controller.bindings`; no view-model getter is read.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `hook-event-stream`: bounded, always-transportable payload copies; flush survives a post error.
- `state-store-inspection`: attach is all or nothing.
- `component-inspector`: binding detection by shape; Aurelia 2 template expression hints.

## Impact

`src/hook/sanitize.ts`, `src/hook/stream.ts`, `src/hook/store.ts`, `src/hook/plugins.ts`, `src/hook/expression.ts`, `src/hook/template-snapshot.ts`, tests `tests/sanitize*.spec.ts` (or the existing sanitize tests), `tests/hook-stream*.spec.ts`, `tests/hook-store*.spec.ts`, `tests/expression*.spec.ts`, `tests/template-snapshot*.spec.ts`. `hook.js` stays under its bar; recording cost must not rise (QA A/B against `f2d320f2`). No pre-hook, manifest, permission or dependency change.
