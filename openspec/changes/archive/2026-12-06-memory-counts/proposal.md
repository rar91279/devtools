## Why

The user asked for "memory" (`profiler-rethink.md` §5). Chrome's `performance.memory` is rounded and refreshed at most every 20 minutes, useless for before/after; `measureUserAgentSpecificMemory` works only on cross-origin isolated pages. What the hook can count exactly and cheaply is what an Aurelia developer reasons about: components, views, bindings, subscribers, DOM nodes and listeners. The user chose a separate Memory tab and no `performance.memory` (§11 answers 3 and 5).

Roadmap feature id: `memory-counts` (roadmap "Next: round 11", item 5; architecture §17 R11-5).
Dependencies: `round-10-leftovers`. Can run in parallel with items 2-4.

## What Changes

- New Memory tab after the Profiler with "Take snapshot", "Collect garbage" and "Clear".
- A counts table: one column per snapshot and a "Change" column against the previous one.
- Rows: Components on the page, Views, Bindings, Message subscribers, Signal subscribers, DOM nodes in the app, Window and document listeners; Page memory only on cross-origin isolated pages.
- "Collect garbage" runs a full garbage collection through the DevTools Command Line API (`queryObjects`) and says it may print an empty list in the Console.
- Aurelia 1: the rows that work and one line saying what needs Aurelia 2.

Out of scope: the leak check (item 6), heap snapshots and retainer paths (Chrome's Memory panel), `performance.memory`, Aurelia 1 component counts (round 12).

## Capabilities

### New Capabilities
- `memory-inspection`: the hook's exact counts, page memory measurement and listener counting.
- `memory-tab`: the Memory tab UI.

### Modified Capabilities
- `devtools-panel`: ADDED "Memory tab in the tab list".

## Impact

- New `src/hook/memory.ts`, `src/hook/install.ts` (methods, own-listener helper), `src/shared/types.ts` (`MemoryCounts`), `src/sidebar/sidebar-debug-host.ts` (eval strings passing `getEventListeners` and running `queryObjects`), new `src/panel/tabs/memory-tab.ts|html` registered in `src/panel/main.ts`, `src/panel/panel-app.*` (tab list), `src/sidebar/sidebar-app.css`.
- Tests: new `tests/hook-memory.spec.ts`, `tests/memory-tab.spec.ts`, `tests/panel-app.spec.ts`; new e2e `memory-devtools.spec.ts`; user guide and a new Antora `memory.adoc` with screenshots.
- No new dependency or permission: `getEventListeners` and `queryObjects` are Command Line API functions available to `inspectedWindow.eval`, as `inspect()` already is.
