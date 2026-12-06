# Design

## Context

Spikes S1 and S2 (`architecture.md` §17.6): in `chrome.devtools.inspectedWindow.eval`, `queryObjects(function AureliaDevtoolsGc() {})` forces a full garbage collection (a dropped object's `WeakRef` was empty afterwards), adds one Console message showing `Array(0)`, and does not switch panels; `getEventListeners(window)` returns `{ type: [{ listener, useCapture, passive, once, type }] }` and can be passed into a hook call, but includes the extension's own listeners. The panel talks to the hook through `inspectedWindow.eval`, which does not await promises.

## Layout

```
[Take snapshot] [Collect garbage] [Clear]                       [Check for leaks] (item 6)
Measure                          Snapshot 1   Snapshot 2   Change
Components on the page                  32           33        +1
Views                                   41           42        +1
Bindings                               212          219        +7
Message subscribers                      9            9      same
Signal subscribers                       2            2      same
DOM nodes in the app                   604          618       +14
Window and document listeners           11           12        +1
Page memory is only reported on cross-origin isolated pages. For heap size, use Chrome's Memory panel.
```

## Decisions

**D1 Tab.** "Memory" after "Profiler" in the tab list, on Aurelia 1 and 2. Toolbar: "Take snapshot", "Collect garbage", "Clear" (disabled without snapshots). The leak check button of item 6 goes at the right end.

**D2 Counts (hook `getMemoryCounts`).** One walk of the controller tree of every Aurelia 2 app: `components` = custom element controllers, `views` = synthetic views, `bindings` = bindings of all controllers, `messageSubscribers` = entries of every app event aggregator's subscription maps (found by shape, as the Messaging tab does), `signalSubscribers` = listeners in `ISignaler.signals`; `domNodes` = elements under the app hosts (`querySelectorAll('*').length` per host, shadow roots included); `listeners` = from the `getEventListeners` results passed in by the eval string, or `null` when they were not passed (bridged panel). On Aurelia 1 the component fields are `null`.

**D3 The extension's own listeners.** The hook adds every page listener through one helper that remembers the function in a `WeakSet`; those are left out. The pre-hook's document listener is the first capture listener of each pre-hook event type (it runs at `document_start`) and is left out too. On the fixture S2 saw 10 listener types on window and 14 listeners on document, most of them the extension's (`error`, `unhandledrejection`, `message`, `aurelia-devtools-*`, most `au-started`).

**D4 Page memory.** Only when `crossOriginIsolated` is true: `measurePageMemory()` starts `performance.measureUserAgentSpecificMemory()` and stores the result; `getMemoryCounts` reports `{ state: 'measuring' }`, then `{ state: 'measured', bytes }` or `{ state: 'failed', error }`; the panel polls once a second while measuring and runs the GC eval once, so Chrome measures at that collection instead of after its 20 s timeout. Not isolated: `{ state: 'not-isolated' }` and the note. `performance.memory` is never read.

**D5 Collect garbage.** The eval string `typeof queryObjects === 'function' ? (queryObjects(function AureliaDevtoolsGc() {}), true) : false`. Title: "Runs a full garbage collection. It may print an empty list in the Console." Announces "Garbage collected". The button is not rendered when the Command Line API is missing (bridged panel), because it can never work there.

**D6 Table.** `<table>` with caption "Memory counts" (visually hidden), header row "Measure", "Snapshot <n>" for each snapshot (at most 10, oldest dropped), "Change". Change compares the last two snapshots: "+1", "−3" (U+2212), "same", "–" when either is unknown. Numbers right-aligned with thousands separators. A snapshot that is taking shows "Counting…" in its column.

**D7 States.** Before the first snapshot: "Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed." Aurelia 1: the component rows show "–" and one line under the table "Component counts and the leak check need Aurelia 2." Hook error: its text with Retry. Not detected: the shell's detection state as for every tab.

**D8 Narrow layout.** Below 480 px only the last two snapshots and Change are shown; the toolbar wraps. No horizontal scroll.

## Copy

| Element | Text |
|---|---|
| Tab | Memory |
| Buttons | Take snapshot, Collect garbage, Clear |
| Collect garbage title | Runs a full garbage collection. It may print an empty list in the Console. |
| Rows | Components on the page, Views, Bindings, Message subscribers, Signal subscribers, DOM nodes in the app, Window and document listeners, Page memory |
| Page memory | 41.2 MB (measured by Chrome) / Measuring… Chrome measures at its next garbage collection, up to 20 s. |
| Not isolated | Page memory is only reported on cross-origin isolated pages. For heap size, use Chrome's Memory panel. |
| Empty | Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed. |
| Aurelia 1 | Component counts and the leak check need Aurelia 2. |
| Announcements | Snapshot 2 taken, Garbage collected, Snapshots cleared |

## Aurelia 1 and 2

Both. Aurelia 1 counts DOM nodes, listeners and page memory; component rows show "–".

## Risks

- Large pages: the tree walk is bounded by the budget (50 ms on 5,000 nodes); counts are taken only on demand.
- The extension's listener share could change with new hook features; the helper keeps it out by construction, and a unit test fails when a hook listener bypasses it.

## Implementation notes

- The Clear button reads "Clear" and is named "Clear snapshots" (title too), so screen readers do not read the ⊘ icon.
- Change of Page memory compares two measured values in MB ("+1.2 MB"); a failed measurement shows "Not measured: <error>".
- Views and components count active controllers only, as the component tree does; views kept in a template controller's cache are not counted.
- Nested app hosts are counted once: a host inside another app's host is skipped for DOM nodes.
- The Memory screenshots use the bridged panel with a CDP `Runtime.evaluate` that has the Command Line API, so the listener row and Collect garbage look as in real DevTools.
