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
**The one pixel** comes from none of the three. Read from the font files: Segoe UI has an ascent of 1.079 em, Consolas 0.920 em, both a descent of 0.251 em. At 12 px that is 13 and 11 px, so a row that centres its cells puts code 1 px higher. The fonts of macOS and Linux differ by less than half a pixel. `tokens.css` therefore declares Consolas once more with the height of Segoe UI and puts it first in `--font-code`; this moves every place where both fonts meet, the colon of a value row too. The rows of lists and trees also align by the baseline, because of the 11 px texts in them.

**Column menus and dragged widths** use the same elements in tables and grids. Only the padding of table cells changed: 8 px on both sides in every table, so the rule for tables with handles is gone.

**Shared rule.** `src/sidebar/styles/lists.css` has `.list-row` and `.list-head` for grids, `.list-table` for tables and `.num` for numbers. The copies in the tabs are gone: hover, selection, header colours, header fonts, number alignment and three focus rings. The unit test for rules that never win covers the new classes.

**Also changed by it**
- Header and rows have the soft line everywhere; Timeline, Ranked, Memory and Differences had the darker one.
- Ranked and the activity list have lines between their rows. The ruler of the Waterfall is grey.
- Problems starts 8 px from the edge instead of 12, as the other lists.
- A header row of a table in a detail or a plugin is grey from the edge of the pane; its text stays at 8 px.
- A row of the Store no longer darkens while the mouse button is down.
- The numbers right: In use, Changes, Fields, Errors and the Count of i18n Missing.

**Kept.** A table row is higher while a text in it wraps: cutting it would hide translations and messages. Tables in details, plugins and Memory stay as wide as their content. Trees have no line between rows. The blue ring of a cell in Memory's flame graph stays, because magenta marks the selected cell there.

**Not seen in a browser.** The look is checked by reading the styles and templates; heights, baselines and colours are for QA.

**Bytes**, all unchanged: hook.js 258,939, hook-plugins.js 19,917, hook-agents.js 29,941, prehook.js 3,714.
