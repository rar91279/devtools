## Why

Round 51 UX 10, 11, 22 and 24 (`ux-51.md`) were sent to the backlog as "consistency work across tabs, no wrong data". Three of them do show numbers that disagree on screen, which reads as wrong data to a user; the Project Owner picks the parts that remove a visible contradiction and leaves the renames (roadmap "Next: round 52", order 5). Feature ids: `timeline-tab-ui`, `store-tab`, `profiler-tab-ui`; no dependency.

- UX 10 (part): the Timeline duration column has no header, and the chip counts ignore the text filter, so "Events 12" sits over a list of 2 rows.
- UX 11: the Store shows times to a tenth (`23:59:52.7`, `store-tab.ts:820` cuts `formatTimestamp` to 10 characters) while Timeline, Messaging and Router show milliseconds.
- UX 22: a watched-change row's detail shows `from: "7"`, `to: "8"` as strings (`changePreview`, `src/hook/timeline.ts:585`) next to the payload's typed `oldValue: 7`, `newValue: 8`.
- UX 24: the Profiler list says "2.2 ms" for a row whose Selected row says "2.1 ms". Both use one decimal, so the two places read different values or round differently; measure first.

## What Changes

- Timeline: a "Duration" column header; chip counts count the rows that pass the text filter (the chips' own on/off state is not applied to its own count).
- Store: times with milliseconds, like the other tabs; the column widens to fit.
- Timeline change detail: the `from`/`to` rows go; the typed payload values stay (the row title keeps "from → to").
- Profiler: the list and Selected row show the same number for the same row.

Left out (backlog): renaming the Type column or chips (UX 10, the Events hint already names watched changes), folding a navigation's three rows (UX 10), "Reload and record" vs "Reload and profile" (UX 24 first part; two different actions on two tabs).

## Capabilities

### Modified Capabilities
- `timeline-tab-ui`: Duration header, filtered chip counts, one change detail.
- `store-tab`: millisecond times.
- `profiler-tab-ui`: one duration per row.

## Impact

`src/panel/tabs/timeline-tab.*`, `store-tab.ts|css`, `profiler-tab.ts`, maybe `src/shared/profile.ts`; no hook change (the payload already carries typed values). No `types.ts` change. v1: same as v2 (v1 Timeline, Store and Profiler use the same tabs).
