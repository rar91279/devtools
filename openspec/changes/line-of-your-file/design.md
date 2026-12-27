## Context

`siteLabel` (`src/sidebar/format.ts:187`) prints the line it gets. The click goes through `debugHost.locator.locate(url, line - 1, column - 1)`. The Timeline maps "Set from" already (`timeline-tab.ts`), so the pattern exists.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. The locator tells three cases apart: no source map, a map that could not be loaded, a position that is not in the map. If it does not, make it.
2. List every place that prints `file:line` from a page site; also titles, `aria-label` and Copy.
3. Which of these texts agents get: they are made in the page without a source map. Write down what agents do not get.

## Decisions

- The text uses the same lookup as the click. No wrong number is ever shown, not even for a moment: file name alone until the answer is there.
- Only rows on the screen ask. Answers are kept per site and dropped at a page load. Nothing waits for them.
- No map: the line is real and shows. Map unreadable or position unknown: the file name alone.
- Filter and search in Problems use the shown text.
- Agents keep the generated position when they cannot map it, named as such in the docs.

## Risks

- A label that grows by `:23` moves its neighbours. Rows are cut at the end already; check the narrow panes.
- A page with hundreds of errors must not load a source map per row: one load per file.
