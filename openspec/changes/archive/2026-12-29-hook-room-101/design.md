## Context

The minifier shortens a local name to one or two letters but leaves `Object.keys` as it is, so each use costs 11 characters. `natives.ts` already holds such names. `guarded` is in `error-text.ts`.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Measure each name alone. Alone on HEAD: `Object.keys` -318 in `hook.js` and -52 in `hook-plugins.js`; `values`, `entries`, `fromEntries` -402; `defineProperty` -184; `assign` -148; `hasOwn` -148 and -64; `JSON.stringify` -126, -70 and -31; `Math.max` and `min` -108, but +6 in `hook-plugins.js` and in `hook-agents.js`; `Array.from` -26. Six more (`Array.isArray` where it is not used yet, `Symbol.for`, `Object.is`, `isExtensible`, `freeze`, `JSON.parse`) give 55 together in `hook.js`.
2. A name that costs bytes in one script is not used there.
3. `guarded` measured alone: `finish` of `leaks.ts` -13, `part` of `messaging.ts` -23, `readMessagingListeners` and `publishMessage` -27.
4. `natives.ts` must load outside a page, and `prehook.ts` stays as it is: 3,714 bytes.
5. No test replaces one of these natives after the import. Look for `spyOn(Object`, `spyOn(JSON` and `spyOn(Date`; `Date.now` with fake timers must stay fake, else leave it out.

## Decisions

- The names say what they are: `keysOf`, `entriesOf`, `assign`, `toText` and so on; one place, `natives.ts`.
- Goal: 2,000 in `hook.js`, 200 in `hook-plugins.js`. The roadmap named 400 and 200 for the two small scripts; that much is not needed, and nothing else is moved for it.
- Look at the other sites with `errorOf(error)` next: `console-refs.ts`, `memory.ts`, `plugins.ts`, `property-watch.ts`, `reactivity.ts`, `scope-chain.ts`, `services.ts`, `store.ts`, `tree.ts`. Each gives 5 to 15 bytes.
- Known dead end: one helper for `JSON.parse` with `Invalid JSON` costs 7 bytes more.
- Stop when the goal is reached.

## Risks

- A page that replaces `Object.keys` after the hook loaded no longer reaches the hook. That is better, not worse.
- `hasOwn` or `keys` can collide with a local name; the type check finds it.
