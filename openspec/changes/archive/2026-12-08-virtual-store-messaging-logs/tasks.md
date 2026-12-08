# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Measure on the starting commit (design "Measurement"): Store and Messaging tab switch, filter keystroke, appended action, DOM node count and panel heap with 5000 Store records (Timeline buffer 5000, v2 fixture without `?bigstate`) and 500 messages. Check that Store notes rows have the option row height and whether the Timeline sets `aria-setsize`/`aria-posinset`. Record both here.
  - Before (HEAD 98b3a63; `LOG_COST=1 e2e/tests/log-cost-devtools.spec.ts`, medians of 7 of the panel's script time from a CPU profile, filter "e" keeps every row): Store 5000 rows: tab switch 37.8 ms, filter keystroke 35.1 ms, appended action 44.6 ms; Messages 500 rows: tab switch 34.9 ms, filter keystroke 59.9 ms, appended message 58.1 ms; panel DOM 25 716 elements with the Store log, 28 246 with both logs; panel heap 121.6 MB / 119.0 MB after a full collection. (The first wall-clock run, 14-52 ms, ended at the first frame and missed work Aurelia queues after it; the spec now counts script samples.)
  - Store notes rows are `.empty.small` (padding `--space-3`, wrapping text), not the option row height: in a windowed log they get the row height, one line with an ellipsis and the full text as title. The Timeline already sets `aria-setsize`/`aria-posinset`.
  - The Timeline has no "Show in Store"; Store reaches the Timeline (Show in Timeline), not the other way, so 5.1 checks Show in Timeline from a far Store row instead.

## 2. Shared window

- [x] 2.1 Unit first: `ListWindow.slice` returns every item at 300 and a window of at most `viewHeight / rowHeight + 2 × 20` items at 5000; `scrollTo` puts index 4000 inside the next slice.
- [x] 2.2 Implement `ListWindow` in `virtual-window.ts`; move the Timeline onto it. `tests/timeline-tab.spec.ts` passes unchanged.
  - Built as two functions, `sliceWindow` and `scrollRowIntoView`, next to `windowOf`, instead of a `ListWindow` class: each tab keeps its own `viewTop`/`viewHeight`/`rowHeight` fields, so the `@computed` deps stay plain property names and the Timeline needed no other change. `tests/virtual-window.spec.ts` covers both.

## 3. Store log

- [x] 3.1 Failing unit first: 5000 records render at most the window of option rows; 299 render all; End and Jump to record 4000 put it in the window with `aria-selected` true; an action arriving above the view keeps `scrollTop` on the same row; a filter result list windows the same way.
- [x] 3.2 Implement D2 (and D4).
  - The scroller is the start `.store-pane` (now `position: relative`, so the log's `offsetTop` is its offset); scroll and a ResizeObserver on the pane update the window, no frame throttle (both already come once per frame). PageUp/PageDown now step by the pane's height (they used the unscrolled log's full height before). `marks` is built for the rendered rows only. The selected row is focused by its `aria-posinset`, because the tab stop comes from `marks`, which update after the rows render (store.spec "Enter jumps" caught focus staying on the old row). Row times are formatted once per record (`toLocaleTimeString` was the costliest part of a 5000-row rebuild); the same in Messaging.

## 4. Messaging log

- [x] 4.1 Failing unit first: 500 messages render the window; `selectMessage(seq)` on an unrendered row scrolls it in and selects it; Home and End.
- [x] 4.2 Implement D3.

## 5. E2E

- [x] 5.1 (`e2e/tests/long-logs-devtools.spec.ts`; Show in Timeline from the row a thousand rows down replaces Show in Store, which does not exist) v2 fixture, Timeline buffer 5000, 5000 Store increments: the log shows the newest row, End/Home and the filter work, `timeline-store-links-devtools` Show in Store lands on the right row; 500 publishes in Messaging: the same. Aurelia 1 Store and Messaging once each (shared panel code).
- [x] 5.2 `timeline-long-list-devtools`, `store-devtools` and `messaging-devtools` stay green (also `timeline-store-links-devtools`, `store`, `messaging-panel`, `messaging`: 72 + 41 passed).

## 6. Close

- [x] 6.1 After: repeat 1.1 on the item's last commit; numbers next to the before ones here.
  - After (37fc188, same spec): Store tab switch 37.8 → 6.0 ms, filter keystroke 35.1 → 5.2 ms, appended action 44.6 → 9.7 ms; Messages tab switch 34.9 → 7.9 ms, filter keystroke 59.9 → 2.4 ms, appended message 58.1 → 3.0 ms; panel DOM 25 716 → 865 and 28 246 → 996 elements; panel heap 121.6 → 13.5 MB and 119.0 → 14.3 MB.
- [x] 6.2 User guide and Antora: no visible change; only a sentence if the guide names the log as rendering every row. (Added the Timeline's sentence that DevTools' own Find sees only the rows in view to the Store and Messages sections; no screenshot changes, they show short logs.)
- [x] 6.3 Sync specs `store-tab`, `messaging-tab`; `openspec validate virtual-store-messaging-logs --strict`.
- [x] 6.4 Senior Engineer code-quality review; fix should-fix findings. (Approved, no actionable finding.)
- [x] 6.5 `bun run build` so `dist/` is current.
