## Context

Read on HEAD `d3d6bc93`. `resources-tab.ts:41-45` `countWord` gives "3 rendered", "not rendered", "used 2 times", "not used"; `badgesOf` (`:47-56`) puts it into a count badge (`text` and `word`); `summary` (`:243-248`) adds the count only for elements and attributes; the column header "On page" (`resources-tab.html:29`) has no title; the filter input (`:7-16`) has `aria-describedby` only; `tree-view` renders badges with `aria-hidden` and the row label carries the words (check in Verify first 1).

## Verify first

1. Read how `tree-view` builds a row's accessible name from `badge.word` (the count must still be spoken as words).
2. Find the tree's DOM id (or give `tree-view` one through an existing bindable) for `aria-controls`; no new bindable if an id already exists.
3. Grep `e2e/` for the shapes `/\d+ rendered/`, `'not rendered'`, `/used \d+ time/` in tree assertions.

## Decisions

**D1** Count badge `text`: `String(n)` when n > 0, empty (no badge rendered) when 0; `word` keeps `countWord(row)`.

**D2** Column header title: "Rendered now (elements and attributes) or bindings that use it now (converters and behaviors)".

**D3** `summary` adds `countWord(r)` for every kind whose `rendered` is known.

**D4** Filter `aria-controls` = the tree id.

## Noise check (UX expert)

The column loses a repeated word on every row and the 0 rows go blank; nothing new is always visible (the unit is in a title).

## Not done

- 3.27: true at HEAD, nothing to build.
