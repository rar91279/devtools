## Context

Read on HEAD `a4a9c47e`. Bytes: `build/hook.js` 254,451 (unchanged by this change).

At HEAD (open): `overview-tab.ts:115` pushes `plural(errors, 'lifecycle error')` with `errors: true`; `:212` sums `errorTotal` over all roots only for it; `:233` routes the item's click to `showErrors()`. The app card button (`overview-tab.html:39`) opens the same search.

## Verify first

1. Unit: `pageStatus` with errors and nothing recording returns no items, so no "This page" section; fails at HEAD.
2. Grep `tests/`, `e2e/` and `e2e/docs/` for "lifecycle error", `errors: true` and `errorTotal`.
3. Check the iframe case: the card errors and the old page total both come from the selected frame's roots, so nothing is lost when the item goes.

## Decisions

**D1** `pageStatus(tabs, frames)` without the errors argument; `errorTotal`, `PageItem.errors` and the click branch go (dead code otherwise). `showErrors()` stays for the card.

## Not done

- No error dot or count elsewhere on the Overview.
