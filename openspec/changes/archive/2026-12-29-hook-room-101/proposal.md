## Why

Feature R101/1 (group 1, M). Depends on nothing; items 2 to 10, 12, 13 and 16 need its bytes.

`hook.js` has 76 bytes left, `hook-plugins.js` 5 and `hook-agents.js` 13. The items of this round need about 2,000, 204 and 0 bytes.

## What Changes

- Short names in `src/hook/natives.ts` for the native calls that stand in the scripts again and again, as `isArray`, `getProto` and `ownDesc` do already: `Object.keys` (44 times), `values`, `entries`, `fromEntries`, `assign`, `hasOwn`, `defineProperty`, `getOwnPropertyDescriptors`, `JSON.stringify`, `Math.max`, `Math.min`, `Array.from`, `Date.now`.
- `guarded` for reads that still have their own `catch` with `errorOf`.
- Same behaviour, no function removed, also none for agents.

**Aurelia 1:** nothing changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-packaging`: Room in the hook is won without loss

## Impact

- `src/hook/natives.ts` and the files of `src/hook`, `src/hook-plugins`, `src/hook-agents` that use the calls
- No panel code
- Bytes, measured in a scratch build that was only built: `hook.js` 258,305 (-1,619), `hook-plugins.js` 19,797 (-198), `hook-agents.js` 29,971 (-16)
