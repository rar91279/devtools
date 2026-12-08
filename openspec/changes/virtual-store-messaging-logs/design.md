# Design

## Context

HEAD `b44a013` (names binding, lines not).

- Store: `store-tab.html` repeats every `rows` entry (the `rows` getter in `store-tab.ts`), notes rows (`isOption: false`) included; the log size follows `deps.bufferSize()` (`store.ts`, the Timeline buffer, 50-5000). Selection by record `seq`, Jump to state, `onLogKeydown` (arrows, Home, End, PageUp/PageDown), roving `tabindex`, keep place when rows arrive above the view.
- Messaging: `messaging-tab.html` repeats every `messageRows` entry; `message-log.ts` capacity 500; `selectMessage(seq)`, `onMessageKeydown`, `messageTabStop`.
- Timeline: `virtual` (> `VIRTUAL_MIN_ROWS`), `rendered` (`@computed` over `visibleItems`, `viewTop`, `viewHeight`, `rowHeight`) from `windowOf`, `windowTop`/`totalHeight` spacers, `rowHeight` from the list's CSS `--row` re-measured on font change, `scrollToItem` before focus with `preventScroll`.

## Decisions

**D1 Shared window state.** `virtual-window.ts` gains a small class `ListWindow` (no Aurelia dependency) holding `viewTop`, `viewHeight`, `rowHeight` and the methods the Timeline has inline: `measure(list)` (reads `--row`), `update(list, offset)` on scroll and resize, `slice(items)` returning `{ start, items }` (all items at or below `VIRTUAL_MIN_ROWS`), `top(start)`, `total(count)` and `scrollTo(list, index, block, offset)`. The Timeline switches to it first with its tests unchanged (pure refactor), then Store and Messaging use it. `@computed` getters in each tab list the `ListWindow` fields as deps (Aurelia tracks only what the template expression touches; CLAUDE.md).

**D2 Store log.** `rendered` over `rows` (notes count as rows; their height is the same `--row`, checked in 1.1; if not, notes are excluded from the window by giving them the option row height). The template repeats `rendered.items` between a top spacer (`height: windowTop`) and a bottom spacer, both `aria-hidden`. Keyboard handlers move the selection index over `rows`, call `scrollTo` then focus the rendered option with `preventScroll`. Keep place: when rows arrive above the view, `scrollTop` grows by `added × rowHeight` (the existing rule, now in rows instead of measured DOM). Jump to state and Show in Store from the Timeline select by `seq` and `scrollTo(center)`.

**D3 Messaging log.** The same over `messageRows`; `selectMessage(seq)` on an unrendered row scrolls it into the window first.

**D4 Listbox semantics.** `aria-setsize` and `aria-posinset` on each rendered option so screen readers keep the full count, as the Timeline does (checked in 1.1; added to all three if the Timeline lacks them).

## ASK USER (recorded default)

- The Store and Messaging logs render only the rows in view above 300 rows, as the Timeline; no visible change. Default: yes (user, 2026-12-08).

## Measurement

Panel cost, before (first task, starting commit) and after (last task): with 5000 Store records and 500 messages, headless real DevTools with the panel open, the panel's own `performance.now` from the tab switch to the first `requestAnimationFrame` after the rows render (median of 7), one filter keystroke, one appended action with the log full, the panel's DOM node count and its heap after a full collection (as the soak reads it). Not a page recording path.

## Risks

- Keyboard and selection on rows outside the window: the Timeline's `timeline-long-list-devtools` is the model for the e2e.
- Notes rows of a different height would break the arithmetic; 1.1 checks it.

## Build notes

- D1: two functions (`sliceWindow`, `scrollRowIntoView`) instead of a `ListWindow` class; each tab keeps its own view fields so the `@computed` deps stay plain names. `tree-view` keeps its own copy (out of scope).
- D2: the Store log scrolls in the start `.store-pane`, which also holds the toolbar and notices; the log's `offsetTop` in the pane is the offset. Notes take the option row height only in a windowed log (one line, full text as title). The Timeline has no Show in Store, so the e2e uses Show in Timeline from a far Store row.
- D4: `aria-setsize`/`aria-posinset` on every Store and Messages option; the Store counts options only, notes have no position.
