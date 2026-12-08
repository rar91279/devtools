# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 Measure on the starting commit (design "Measurement"): Store and Messaging tab switch, filter keystroke, appended action, DOM node count and panel heap with 5000 Store records (Timeline buffer 5000, v2 fixture without `?bigstate`) and 500 messages. Check that Store notes rows have the option row height and whether the Timeline sets `aria-setsize`/`aria-posinset`. Record both here.
  - Before (HEAD 98b3a63; `LOG_COST=1` `e2e/tests/log-cost-devtools.spec.ts`, medians of 7, filter "e" keeps every row): Store 5000 rows: tab switch 14.2 ms, filter keystroke 26.9 ms, appended action 28.4 ms; Messages 500 rows: tab switch 35.9 ms, filter keystroke 39.1 ms, appended message 51.9 ms; panel DOM 25 716 elements with the Store log, 28 246 with both logs; panel heap 118.3 MB after a full collection.
  - Store notes rows are `.empty.small` (padding `--space-3`, wrapping text), not the option row height: in a windowed log they get the row height, one line with an ellipsis and the full text as title. The Timeline already sets `aria-setsize`/`aria-posinset`.
  - The Timeline has no "Show in Store"; Store reaches the Timeline (Show in Timeline), not the other way, so 5.1 checks Show in Timeline from a far Store row instead.

## 2. Shared window

- [ ] 2.1 Unit first: `ListWindow.slice` returns every item at 300 and a window of at most `viewHeight / rowHeight + 2 × 20` items at 5000; `scrollTo` puts index 4000 inside the next slice.
- [ ] 2.2 Implement `ListWindow` in `virtual-window.ts`; move the Timeline onto it. `tests/timeline-tab.spec.ts` passes unchanged.

## 3. Store log

- [ ] 3.1 Failing unit first: 5000 records render at most the window of option rows; 299 render all; End and Jump to record 4000 put it in the window with `aria-selected` true; an action arriving above the view keeps `scrollTop` on the same row; a filter result list windows the same way.
- [ ] 3.2 Implement D2 (and D4).

## 4. Messaging log

- [ ] 4.1 Failing unit first: 500 messages render the window; `selectMessage(seq)` on an unrendered row scrolls it in and selects it; Home and End.
- [ ] 4.2 Implement D3.

## 5. E2E

- [ ] 5.1 v2 fixture, Timeline buffer 5000, 5000 Store increments: the log shows the newest row, End/Home and the filter work, `timeline-store-links-devtools` Show in Store lands on the right row; 500 publishes in Messaging: the same. Aurelia 1 Store and Messaging once each (shared panel code).
- [ ] 5.2 `timeline-long-list-devtools`, `store-devtools` and `messaging-devtools` stay green.

## 6. Close

- [ ] 6.1 After: repeat 1.1 on the item's last commit; numbers next to the before ones here.
- [ ] 6.2 User guide and Antora: no visible change; only a sentence if the guide names the log as rendering every row.
- [ ] 6.3 Sync specs `store-tab`, `messaging-tab`; `openspec validate virtual-store-messaging-logs --strict`.
- [ ] 6.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 6.5 `bun run build` so `dist/` is current.
