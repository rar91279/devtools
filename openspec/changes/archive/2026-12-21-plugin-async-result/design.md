## Context

Read on HEAD `bb7b71d3`. Bytes (built): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714.

At HEAD (open): `src/hook/plugins.ts:105` `call()` passes `fn()` straight to `normalize`, so a Promise becomes empty content; `runAction` (`:200`) and `editValue` (`:210`) return `{ ok: true }` after any return value.

## Verify first

1. Unit: a plugin whose `panel` is `async () => ({ rows: [] })` gets an error naming `panel()`; an `onAction` returning `Promise.reject(new Error('x'))` gets an error and no unhandled rejection; both fail at HEAD.
2. Measure `build/hook.js` after the change; stop at +120 and shorten the texts first.

## Decisions

**D1 One helper.** `thenable(value, what)` returns an error text (and attaches a no-op rejection handler) when `typeof value?.then === 'function'`; `call`, `runAction` and `editValue` use it. Hook work only on demand (the calls already run only on pull or on a user action).

## Not done

- Awaiting async providers: the page calls are synchronous `inspectedWindow.eval` answers; making them async is a transport change for no asked need.
