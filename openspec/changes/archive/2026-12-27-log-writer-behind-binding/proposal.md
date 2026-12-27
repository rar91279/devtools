## Why
A value that arrives through a binding logs only `counter.value: 0 → 1`. This is the usual case for a bindable, and the line that wrote it is not named. Feature: round 98 item 2, review point 6. Depends on: `hook-headroom-round-98`.

## What Changes
- First line `counter.value: 3 → 4 through a binding`, second line `at App.increment (app.ts:101:5)`.
- Without a line of the app the log is as today and claims nothing.

## Capabilities
### Modified Capabilities
- `property-watch-and-break`.

## Impact
`src/hook/install.ts` (`writer`), `src/shared/stack.ts`, `src/hook/property-watch.ts`, `src/hook/reactivity.ts`; components.adoc, console.adoc.
