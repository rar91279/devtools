## Context

`mostTimeIn` and `slowestStep` in `src/shared/profile.ts` hold both answers. `parseDurationFilter` in `text-match.ts` reads `>1` for the Timeline. The Waterfall and Ranked share one filter field.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. `slowestStep` can be asked for the rows inside one frame only, as `mostTimeIn` does.
2. What is in the title of `Total` when updates were joined ("Approximate: …"): both texts must fit.
3. That Alt+C presses the new button and nothing else in the detail has the key.

## Decisions

- The step counts when it took at least half of the time that the line names. Compile and render are no methods and are not named.
- The method is text in the line; Sources and Editor stay in Ranked.
- The id of the column stays `total`, so stored widths and hidden columns survive.
- In Ranked the `>1` counts for Time; the text rest filters names as before. The tooltip there says the same.
- Ancestors of a matching Waterfall row stay visible, as with a name.
- `Select in Components` stands there for one instance that is still on the page; for one that is gone neither button shows.

## Risks

- Saved pictures and docs with `Total`. The docs pictures are QA's work.
