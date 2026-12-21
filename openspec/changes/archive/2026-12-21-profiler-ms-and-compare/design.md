## Context

Read on HEAD `a4a9c47e`. Bytes: `build/hook.js` 254,451 (unchanged by this change).

At HEAD (open):
- `src/shared/profile.ts:51` `formatMs` prints `ms.toFixed(1)` under 10, so 0.03 reads "0.0".
- `profiler-tab.ts:121` `oneDecimal` (Compare Before/After and change) the same; `:826` colours any non-zero rounded change.
- The ruler's first tick is `formatMs(0)` ("0.0 ms" today).

## Verify first

1. Unit: `formatMs(0.03)` is "<0.1", `formatMs(0)` "0", `formatMs(2.04)` "2.0", `formatMs(12.4)` "12"; fails at HEAD.
2. Unit: Compare rows 10.0 -> 10.4 ms (no colour), 10 -> 12 ms (`diff-up`), 0.3 -> 0.9 ms (no colour, under 1 ms), none -> 3 ms (`diff-up`); fails at HEAD.
3. Grep `tests/` and `e2e/` for "0.0 ms" and `diff-up` expectations (three unit hits at HEAD, none in e2e).

## Decisions

**D1** One rule in `formatMs`: `ms === 0 ? '0' : ms < 0.05 ? '<0.1' : …`; `oneDecimal` and `side` apply the same rule (they keep one decimal above 10 ms, which Compare needs). No new helper beyond that.

**D2** `changeClass` only when `|change| >= 1 && (before === null || |change| >= 0.1 * before)`; the change text is unchanged.

## Not done

- No "≈" or other symbol; no setting for the threshold.
