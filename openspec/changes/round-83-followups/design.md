## Context

Read on HEAD `d3d6bc93`. Bytes (built, `dist/` current): `build/hook.js` 254,451, `hook-plugins.js` 16,707, pre-hook 3,714. Panel-side only.

At HEAD: `src/shared/profile.ts:52` `tinyOr = (ms, text) => ms === 0 ? '0' : ms < 0.05 ? '<0.1' : text`; `formatMs` (`:51`) uses it; callers: `profiler-tab.ts:116` `ms`, `:121` `oneDecimal`, `profiler-waterfall.ts:128-129` row time and label, `:148` ruler ticks.

## Verify first

1. Grep every caller of `formatMs`, `tinyOr` and `oneDecimal`; list which print a duration and which a position or a difference (Compare change, ruler tick). Only durations change.
2. A Compare difference of exactly 0 must not read "<0.1": check how `profile-compare.ts` prints a zero change (today "–" or no text) and keep it.
3. Grep `e2e/` and `e2e/docs/` for `' 0 ms'`, `"0 ms"` and `/\b0 ms/` (the shape, not one example).

## Decisions

**D1** `tinyOr` drops the `ms === 0` branch: every value under 0.05 reads "<0.1".

**D2** The ruler gets its own tick text: `t === 0 ? '0 ms' : formatMs(t) + ' ms'`, in `profiler-waterfall.ts`, not a flag on the shared helper.

**D3** Any other zero that is not a duration (found in Verify first 1-2) keeps its text through its own branch at the caller.

## Not done

- Router `transitionPlan` per route (review 2): needs the hook to send only the route's own value; default "show it" stands.
- Noise pass: nothing new visible.
