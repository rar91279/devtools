## Context

Contracts: architecture section 4 is not touched (panel-only layout; no eval, no push message). No new `types.ts` additions. The fit came in `3b1e284e` and `9e6316b7` (round 52 `round-52-backlog` D2); the spec was synced in `2449a71d`.

## Decisions

**D1 Delete the fit (R52-1).** Revert the split-pane part of `3b1e284e` and `9e6316b7` by hand (later commits touched the same files): remove `fitStart`, `fitPx`, `isFitting`, `fitStartChanged`, `measureStart`, `splitEl`, `startEl`, the `fitStartChanged()` call in `attached` and the stacked-switch branch in `resize`; `startSize` goes back to `clamp(round(ratio * size))`; the two `ref`s leave `split-pane.html`; `fit-start.bind` leaves `services-tab.html`. Keep everything else in `split-pane` as it is (stored ratios, keyboard, `storedStacked` only if still read; drop it if nothing reads it after the removal). Rejected: measure again after the tree renders (needs a `ResizeObserver` or `MutationObserver` on the slotted content, and still a forced synchronous layout by setting `--split-start: 0px` and reading `scrollHeight` on every re-measure; performance comes before the two rows it gains); a lower default stacked share for Services only (a new per-pane option nobody asked for).

## Risks

- Narrow panels show the 40 % container tree again (UX 13 as reported). Accepted: one drag sets and stores the height; the backlog records UX 13 as won't do.
