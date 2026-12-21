## Why

Round 82, user decision 2026-12-21: top finding 2.5 of `docs/team/tab-review-2026-12-21.md`. A plugin's async `panel()` or `inspector()` shows as empty with no error, and an async `onAction()` or `onEdit()` reports success even when its Promise rejects.

## What Changes

- `call()` (panel and inspector providers): a result with a `then` function becomes the error "<label>: panel() returned a Promise. Return the content synchronously." (or "inspector()"). The Promise's rejection is caught so it does not show as an unhandled rejection.
- `runAction` and `editValue`: a returned thenable becomes the error "<label>: onAction() returned a Promise. It ran, but DevTools cannot wait for it; finish synchronously." (or "onEdit()"), with the rejection caught.
- Docs: one sentence in `docs/antora/.../plugins.adoc` (and the user guide's plugin section): providers and handlers run synchronously; start async work yourself and show its result on the next refresh.

## Capabilities

### Modified Capabilities
- `plugin-api`: provider and handler results are synchronous.

## Impact

`src/hook/plugins.ts` (in `build/hook.js`, at most +120 bytes), `tests/plugins*.spec.ts`, plugin docs. The panel already shows a provider error with Retry and an action error in its notice; no panel change. Aurelia 1 and 2 alike.
