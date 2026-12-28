## Context

The hook works out the place of the write for the log line and drops it afterwards.

Contracts: `architecture.md` section 4. New in `types.ts`: `last` on the watch state: old and new value as text, place and name of the writer.

## Verify first

1. Measure what is left after R99/22.
2. How the row learns of a change: the read of the shown values every second gets the watch state already.
3. Hide values: the tooltip holds values. They must be masked like the row.

## Decisions

- One last write per watch, kept as text, so nothing of the page is held.
- The line is shown by the label of R99/2: file first, then the line of the original.
- A write through a binding shows what the log line shows.
- With Pause on only: "pauses on change" stays, "set from" follows.
- The value itself does not stand on the row twice.

## Risks

- A longer badge in a narrow row: it is cut before the name and the value.
