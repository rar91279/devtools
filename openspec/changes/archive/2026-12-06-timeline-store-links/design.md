# Design

## Context

- `recordEvent(binding, event)` in `src/hook/timeline.ts` pushes an `events` row with `detail.target` = `describeTarget(binding.target ?? event.currentTarget)` (a string such as `button#save.primary`). Rows are kept in a ring buffer of the configured size and cleared by Clear.
- Navigation rows: Aurelia 2 router events (`detail.id` = navigation id, `detail.instructions`), Aurelia 1 history patches (`detail.from`, `detail.to`), page-load rows (`detail.instructions`, `detail.trigger`).
- The Router tab's History view lists `HistoryItem { id: number | null, instructions, kind, … }`; its Routes view selects by node id.
- Store records use `deps.now ?? Date.now`; Timeline rows use `performance.timeOrigin + performance.now()`.

## Decisions

**D1 Weak targets.** `timeline.ts` keeps `targets = new Map<string, WeakRef<Element>>()`; `recordEvent` stores the target element under the new row's id when it is an `Element`. When the ring buffer drops a row, and on clear, its entry is deleted, so the map never outgrows the buffer. `WeakRef` never keeps a removed node alive. New hook method `getTimelineTarget(rowId): Element | HookCallError`: the deref'd element when it is still connected, else `{ error: 'gone' }`.

**D2 Reveal the target.** In the Timeline detail, the Event section of an `events` row with a target gets a `text-btn` "Reveal in Elements" (`aria-label` "Reveal <target> in Elements"), in the same link row as "Show in Router"; `property-list` has no per-row actions, so the button sits under the properties instead of on the `target` line. It calls `debugHost.revealTimelineTarget(rowId)` = `navigate(inspectSource('getTimelineTarget', rowId))`. `gone` announces "This element is no longer on the page."; other failures use the round 7 navigation copy. No button when the row has no target.

**D3 Show a navigation in the Router.** Navigation rows get a `text-btn` "Show in Router" in the detail. It calls the bound `showNavigation({ id, path })` (`id` from `detail.id`, `path` from `detail.instructions ?? detail.to` reduced to its path); `panel-app` switches to Router and calls `routerTab.showNavigation(target)`: with an `id` that matches a `HistoryItem`, History view with that item selected and focused; else Routes view with the node whose path matches `path` (the existing Test-a-path matcher), else the current route plus the announcement "This navigation is no longer in the Router history. Showing the current route.".

**D4 Same clock.** `timeline.ts` exports `timelineClock` (`performance.timeOrigin + performance.now()`); `install.ts` passes it to the Timeline and `createStoreInspector` uses it as its default clock, so `StoreActionRecord.t` and `TimelineRow.t` compare directly. Existing store times stay epoch milliseconds (unchanged meaning, sub-millisecond precision).

**D5 Show an action in the Timeline.** The Store's selected-action area gets a `text-btn` "Show in Timeline" (`aria-label` "Show <action> in Timeline"). It calls the bound `showTimelineAt(t)`; `panel-app` switches to Timeline and calls `timelineTab.showMoment(t)`: the row with the smallest `|row.t - t|` within 1,000 ms is selected, scrolled into view and focused; a text filter or layer chip that hides it is cleared or turned on first (as `showRegistration` does in Services). No row within 1 s: announce "The Timeline has no events from this moment. Record in the Timeline, then dispatch again.". For the `@init` row the button is disabled with the title "This is the initial state, so there is no moment to show.".

## Data flow

- Target: hook row + WeakRef -> Timeline detail -> `getTimelineTarget` eval -> `inspect(element)` -> Elements.
- Navigation: Timeline detail -> shell -> Router tab (history list and route tree already loaded).
- Store: Store tab record `t` -> shell -> Timeline tab rows (already in the panel).

## Contracts (architecture §4)

- Hook method `getTimelineTarget(rowId: string): Element | HookCallError`.
- No `types.ts` type change (`TimelineRow` unchanged; the WeakRef stays in the page).

## Aurelia 1 vs 2

Navigation link: both (v1 history and page-load rows, v2 router rows). Store link: both (aurelia-store and @aurelia/state). Event target: Aurelia 2 only (DOM event rows are recorded for v2 only).

## Performance

One `Map.set` per recorded DOM event and one delete per dropped row; no extra pull. Lookups only on click. Memory bound: buffer size entries of `WeakRef`.

## Risks

- Ring-buffer pruning misses a path (clear on reload): unit test that the map size never exceeds the buffer after overflow and is empty after clear and after page reload (new hook instance).
- Path matching for navigation rows with query or hash: strip both before matching; fallback announcement otherwise.
- A dispatched action has no nearby Timeline row when the Timeline was not recording: honest announcement (D5).

## Out of scope

Store layer in the Timeline, Timeline to Store links, non-element targets, Messaging.
