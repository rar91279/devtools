## Context

Code and build read on HEAD `b7e3be11` (round 69 archived). Contracts: the hook is evaluated in the page through `inspectedWindow.eval`; its public surface is `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` (`src/shared/types.ts`); public hook methods, their arguments and results stay. Build: `vite.config.mjs` hook mode, esbuild minify, target `chrome111`, `sizeBar('hook.js', 249800)`; `HOOK_SIZES=1` lists the largest modules.

Byte budget on HEAD:

| File | Bytes | Bar | Left |
| --- | --- | --- | --- |
| `build/hook.js` | 249,498 | 249,800 | 302 |
| `build/hook-plugins.js` | 14,661 | 16,000 | 1,339 |
| `build/prehook.js` | 3,714 | 3,840 | 126 |

Counts in the built `hook.js` (occurrences × length): `Array.isArray(` 77 (1,078 bytes), `Object.keys(` 47 (564), `Object.getOwnPropertyDescriptor(` 17 (544), `Object.getPrototypeOf(` 24 (528), `Object.defineProperty(` 12 (264), `Object.entries(` 13 (195), `JSON.stringify(` 15 (225). In `src/hook` sources (the rest come from `src/shared`, which stays): `Array.isArray(` 70, `Object.keys(` 44, `Object.getPrototypeOf(` 24 (1 in `subscribe-recorder.ts`), `Object.getOwnPropertyDescriptor(` 16 (1 in `subscribe-recorder.ts`), `Object.defineProperty(` 14 (2 in `subscribe-recorder.ts`), `Object.entries(` 12. The overlay CSS (`overlay.ts:36`) and the update-flash CSS (`updates.ts:66`) are template strings with source spacing. Top-level names in the minified bundle are two characters, so a call through an alias costs 3 bytes instead of 12 to 32.

The Profiler tool was built and unit-tested in round 69 (777 bytes) and removed at the budget stop; its design was `agent-tools-more` D5.

## Verify first

1. Check that no unit test spies on a static this change aliases from hook code (`spyOn(Array, 'isArray')`, `spyOn(Object, ...)`): today only `JSON.stringify`/`JSON.parse` (`hook-store.spec.ts`, `store-tab.spec.ts`) and `Object.keys` in `value-preview.spec.ts` (a `src/shared` module, not aliased) are spied. An alias captures the original at module load and would bypass such a spy, so `JSON.*` is not aliased.
2. Check that `src/prehook/prehook.ts` does not import `natives.ts` through any module it bundles (`subscribe-recorder.ts`, `devtools-optout.ts`); build the pre-hook and confirm 3,714 bytes before and after.
3. Record `build/hook.js` and `build/hook-plugins.js` bytes on HEAD before the first cut.

## Decisions

**D1 Aliases for built-in statics (`src/hook/natives.ts`).** One hook-only module exports `isArray = Array.isArray`, `keysOf = Object.keys`, `protoOf = Object.getPrototypeOf`, `ownDesc = Object.getOwnPropertyDescriptor`, and, if they still pay, `defineProp = Object.defineProperty` and `entriesOf = Object.entries`. Hook modules import them instead of spelling the static; `subscribe-recorder.ts` and `src/shared` keep the statics (pre-hook bytes; panel code). Same functions, same results: these statics need no `this`. No `JSON.*` alias (Verify first 1). Estimates (source occurrences × saved bytes, minus the declaration):

| Cut | Estimate |
| --- | --- |
| `Array.isArray` (70 × 11) | ~750 |
| `Object.getPrototypeOf` (23 × 19) | ~400 |
| `Object.getOwnPropertyDescriptor` (15 × 29) | ~390 |
| `Object.keys` (44 × 9) | ~370 |
| `Object.defineProperty` (12 × 19) | ~200 |
| `Object.entries` (12 × 12) | ~120 |

**D2 Compact style sheets.** The overlay and update-flash CSS lose the spaces after `:`, `,` and around `{`, the last `;` before `}`, and the newlines; same rules, same values (est. ~150). A unit test that reads the CSS compares rules, not spacing.

**D3 Order and stop.** Cuts in the order of D1's table, then D2; measure `dist/build/hook.js` after each and commit each one with its measured bytes in the body ("perf(hook): ... (-N bytes)"). Stop cutting once at least 1,100 bytes are freed and the next cut would not change the D4 decision; build every cut that is ready if the profiler would otherwise not fit. A cut that saves nothing is reverted. Never: renaming hook globals or message types, dropping a `try`, changing a public hook method, raising the bar.

**D4 Profiler tool (stop rule).** Build `aurelia_profiler` only if `build/hook.js` stays at or under 249,550 (at least 250 bytes free) with it. Measured cost to expect: about 777 bytes, so the cuts must free at least 725 beyond today's 302. If it does not fit, remove it again and record the measured numbers in `docs/team/backlog.md` "Round 70" and the roadmap; do not cut further for it.

Shape, as round 69's D5 built it: `{ action: 'start' | 'stop' | 'status' }` (scalar enum). `start`: when the profiler already records, answer the status with `note: 'Already recording'` and do not take ownership; else `startProfiling()` and remember that the agent owns it. `stop`: only when the agent owns the recording; else `{ error }` saying it was not started by an agent and to stop it in the Aurelia panel; the answer is `{ truncated, activities: [{ trigger, ms, spans }] }` with payload keys masked like the other tools. `status`: `getProfilingStatus()`. The ownership flag clears on stop and when the status shows the recording ended. The group description already names the Profiler only if round 69 left it; otherwise add "Profiler" to it. No other tool changes.

## Copy

- Tool description: "Start, stop or check an Aurelia Profiler recording; stop ends only a recording the agent started."
- `start` while recording: `note: 'Already recording'`.
- `stop` not owned: "Not started by an agent. Stop it in the Aurelia panel."

## Results

Verify first: only `Object.keys` (`value-preview.spec.ts`, a `src/shared` module) and `JSON.*` are spied, neither aliased. The pre-hook bundles `subscribe-recorder.ts` and its import `patch.ts`, so both keep the statics; the pre-hook stayed at 3,714 after every cut. Starting bytes: `hook.js` 249,498, `hook-plugins.js` 14,661.

| Cut | Commit | `hook.js` | `hook-plugins.js` | Saved |
| --- | --- | --- | --- | --- |
| `isArray` (hook modules and plugins) | `20a8289a` | 248,734 | 14,632 | 764 |
| `getProto`, `ownDesc` | `97d9cbfe` | 247,960 | 14,632 | 774 |

The prototype alias is named `getProto`, not `protoOf`: `di.ts` already exports a `protoOf`.

Total freed: 1,538 bytes (target 1,100); 1,840 left under the bar. With the profiler tool at about 777 bytes `hook.js` lands near 248,737, under the 249,550 stop line, so D4 builds it. Under D3 the remaining cuts (`keysOf`, `defineProp`, `entriesOf`, D2 CSS) were not made: they would not change the D4 decision and stay available for a later round (estimated ~840 bytes).

Profiler tool (D4): built in `dd27e34f`; `hook.js` 247,960 -> 248,701 (+741), 1,099 under the bar and 849 under the 249,550 stop line, so it stays. `hook-plugins.js` 14,632 and the pre-hook 3,714 unchanged. Ownership clears only on an agent `stop`: if the panel stops an agent recording and starts its own, a later agent `stop` ends the panel one (a generation id from the profiler would close this; not worth the bytes now).

## Risks

- A page that replaces `Array.isArray` or `Object.keys` after the hook installed: the hook keeps the originals. None known; the hook already captures natives elsewhere (`console-formatter`, the native `WeakMap.set`).
- An agent `stop` taking a panel recording: excluded by the ownership rule; the panel's own Stop still returns the profile to the panel.
- HOOK_MEASURE: aliases and CSS text cost nothing at run time; QA compares install time, heap and recording cost against round 69 and expects noise only.
