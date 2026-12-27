## Context
Measured by the audit: i18n, Validation and Memory use real tables, the others rows in a grid. The Profiler has a hand cursor, a blue ring and no hover colour.

## Verify first
- The one pixel: which of line height, font size and `vertical-align` causes it, in the panel and in the value rows.
- Column menus and dragged widths work the same in tables and grids.

## Decisions
- The table stays a table and the grid a grid: one class for both looks.
- The durations of the Profiler form a column since item 9.
- Labels of headers are in the normal font.
- Tokens for spacing only; `tests/spacing.spec.ts` rejects raw px.

## Risks
- Virtual lists count on 20 px rows; a changed height breaks their scroll place.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
