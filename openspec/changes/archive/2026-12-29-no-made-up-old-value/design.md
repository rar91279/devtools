## Context

`heldBefore` and `keepValue` compare with `===`, and `NaN === NaN` is false. `valuesOf` makes both previews, for the panel, the track and the agents. The panel already drops "(gone)" itself.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Reproduce both in `tests/hook-updates.spec.ts` and in the test of the track.
2. Aurelia 1 writes `NaN` again on every flush, because it compares with `!==`.
3. The test "previews a collected object as (gone)" is about the new value and stays.
4. `-0` and `0`: `Object.is` calls them different and both read "0". Is that possible in a write? If so, keep `===` beside it.

## Decisions

- One rule in `valuesOf`, so all three readers have it. The check in `src/sidebar/format.ts` stays for an older hook.

## Risks

- A `previous` that is missing means "not known" in the panel; its words fit both.
