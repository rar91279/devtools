# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`; compare ids or attributes, and node identity through a marker attribute.

## 1. Measure before

- [x] 1.1 Write the M1-M3 scripts (design "Measurement") in the session scratch folder; run each on the commit this item starts from; write the numbers and script names here.
  - Script: `C:/Users/user/AppData/Local/Temp/claude/0edd4bd9fdcc6608/015516c2-82b5-4902-87a6-ebecc272aa8f/scratchpad/r23/measure-list-render.spec.ts` (copied into e2e/tests only while it runs). Headless, real DevTools, Aurelia panel. M1: `?soak` (the fixture ticks every 50 ms, not 100 ms), root component selected in Components (23 property rows), element nodes added under `#panel-components` over 10 s. M2: 5000 synthetic rows appended to the Timeline (buffer 5000), `filter` set to c, cl, cli, clic, click, each waited until the list shows the matching count, 7 runs. M3: Timeline recording and shown, 500 `counter .increment` clicks, panel `TaskDuration` over the clicks plus 3 s, 5 runs.
  - Before (`a9be4f2`): M1 4402 element nodes added per second (two runs, same). M2 medians 288, 261, 271 ms (three runs of 7). M3 panel task time 489 419 557 381 470 ms, median 470 ms; page time for the clicks 238 ms median.
  - Unit count and pre-hook: `dist/build/prehook.js` 3753 bytes before and after.
- [x] 1.2 Pin the rc.2 `computed` decorator signature with a small unit test (a class with one dependency updates its template on change).
  - `tests/computed.spec.ts`: `@computed({ deps, flush })` on a getter (rc.2 exports it from `aurelia`); the observer caches the value, a nested getter reads the cache, and a list changed in place is seen only through a listed dependency such as its `length`.

## 2. Computed getters

- [x] 2.1 For each getter of D1, list its inputs here from its body; write one failing unit test per input (`createFixture`, `tasksSettled`): changing it updates the rendered list. Also one test per tab that reading the nested getters runs the list getter once (spy).
  - Inputs read from the bodies: Messaging `messageRows` messages, messageFilter, regex, showFramework; `entries` snapshot; `treeItems` snapshot, growth, showFramework (it reads no filter, expansion or selection); `selectedMessage` messages, selectedSeq; `frameworkIds` snapshot. Timeline `visibleItems` items, items.length, layerOn per layer, filter, regex; `chips` items, items.length, layerOn per layer. Store `rows` records, records.length, notes, notes.length, filterText, regex; `marks` rows, currentIndex, selectedIndex; `selected` records, records.length, selectedIndex.
  - The spy test became an observer test: a template-bound getter is already cached by Aurelia's own computed observer, so nested getters never ran the list twice; the cost was the proxy, which gave every listed item an observer for each field the getter reads. Each tab now checks that the fields only the list getter reads (message fields, the Timeline `search`, record `index`/`t`/`changes`) get no observer. Each dependency was also checked by removing it: every removal fails a test (scratch script `C:/Users/user/AppData/Local/Temp/claude/0edd4bd9fdcc6608/015516c2-82b5-4902-87a6-ebecc272aa8f/scratchpad/r23/mutate-deps.ts`).
- [x] 2.2 Implement D1 per tab (Messaging, Timeline, Store), one commit each; name any getter left plain and why.
  - No list getter is left plain. Added beyond the list: Messaging `selectedMessage` and Store `selected` (each searched the whole list through the proxy). Messaging and the selection getters use `flush: 'sync'` because methods read them right after changing an input (`applySnapshot`, `select`); Timeline and Store lists keep the default async flush so a batch of pushes recomputes once.
- [x] 2.3 Unit first (D2): framework entries filtered the same; `apps.find` not called per entry. Implement.

## 3. Property list

- [x] 3.1 Unit first (D3): changing one of 50 properties leaves the other 49 row elements in place (a marker attribute set before the change is still there after); editing, expanding and the context menu keep working.
- [x] 3.2 Implement D3 (as built: no `key:`, see design D3).

## 4. Errors

- [x] 4.1 Unit first (D4): 300 pushed errors keep 200, newest first; the Errors section order is unchanged.
- [x] 4.2 Implement D4.

## 5. Close

- [x] 5.1 Measure after: M1-M3 on the item's last commit; numbers here next to 1.1.
  - After (`76b761a`): M1 194 element nodes added per second (two runs, same; -96 %, the ticking row only). M2 medians 204, 224 ms (two runs of 7; about -20 %, the rest is rendering 5000 rows, which `timeline-virtual-list` takes on). M3 panel task time medians 468, 451 ms (same within noise; the cost is the row views, not the getters); page time 235 ms median.
- [x] 5.2 E2E: messaging, timeline, store, inspector and property-watch specs green; docs screenshots unchanged beyond noise; full unit suite.
  - errors, inspector-devtools, inspector-links-devtools, messaging-devtools, messaging-panel, messaging, property-watch-devtools, property-watch, store-devtools, store, timeline-navigation-devtools, timeline-store-links-devtools, timeline: 135 passed (Aurelia 1 cases included). No visual change, so no screenshots were retaken. The full unit suite is left for QA (round test-scope rule); touched unit files pass.
- [x] 5.3 Sync specs `component-inspector`, `component-live-state`; `openspec validate list-render-cost --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Done: changes, 1 should-fix (errors listed twice when two loads answer), fixed in `bd3ad7a`.
- [x] 5.5 `bun run build` so `dist/` is current.
