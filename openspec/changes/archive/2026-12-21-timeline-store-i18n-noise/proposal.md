## Why

The final noise sweep over every tab and pane (round 84, merged with round 85) found these per-tab findings of `docs/team/tab-review-2026-12-21.md` that no earlier round planned and that are still open at HEAD: Timeline 3.29 (an error's "Source lifecycle" fact), 3.30 (a warning repeats its title as Message, its code, and "Printed 2 times" next to a title that ends "(2 times)"), Store 3.52 (the pinned value is a chip on every row with no header), i18n 3.59 (the "has its own text" line on every key, and a Reveal glyph in the header next to the Used on page rows that reveal the same element).

## What Changes

- Timeline error detail: "Raised in" with "lifecycle hook", "navigation", "unhandled promise rejection" or "uncaught error", instead of "Source" with the raw value.
- Timeline warning detail: no Message fact when it equals the title once "[DEV:aurelia] " is stripped, no Code fact when the title already contains the code, and no "Printed N times" line.
- Store log: while a path is pinned, the column header row gets a column named after the path, and the values are plain muted text, not a chip.
- i18n key detail: the answer line only when the key falls back or shows the key; no Reveal glyph in the header.

## Capabilities

### Modified Capabilities
- `timeline-tab-ui`: warning detail without repeats; error origin in words.
- `store-tab`: pinned value column.
- `i18n-tab`: key detail without the "own text" line and the header Reveal.

## Impact

`src/panel/tabs/timeline-tab.ts|html`, `src/panel/tabs/store-tab.html|css|ts`, `src/panel/tabs/i18n-tab.html|ts`, unit specs, Timeline, Store and i18n e2e (`timeline.spec.ts:121` reads "Printed 2 times"), docs. 0 hook bytes (all panel-side). Aurelia 1 and 2.
