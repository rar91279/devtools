## Context

Code read on HEAD `b0bf6480` (contracts: `docs/team/architecture.md` section 4; pull through `inspectedWindow.eval`, push through the hook stream; only `sidebar-debug-host.ts` and `devtools.ts` call `chrome.*`). Reference only: `git show 20b163f1` on `spike/caused-by`.

- `src/hook/timeline.ts`: `push()` numbers every row (`tl-<seq>`), stores it in the capped `rows` map and emits it. Event rows come from `recordEvent` inside the `handleEvent` wrapper (`eventWrapper`, Aurelia 2 `ListenerBinding`, the Aurelia 1 events layer), publish rows from `recordPublish` inside the `publish` wrapper (`EventAggregator`), navigation rows from `pushNavigation` (router events reach it through the same publish wrapper) and `pushPageLoad`. Each wrapper pushes its row before it calls the original method.
- `src/hook/updates.ts`: `record(binding, component)` counts a write and pushes `{ t, ref: WeakRef(binding) }` to the component's ring (`RECENT_MAX` 20); `recent(id)` describes the live entries; `update-counts` emits `counts` and `last` per frame.
- `src/panel/tabs/timeline-tab.ts`: the Event section's property list is built from `row.detail` (minus `subscribers`, `change`); Copy copies the same fields. `panel-app.ts` already offers `showTimelineAt(t)` to other tabs.
- `src/sidebar/components/inspector-view.html`: Recent updates list (`recentUpdateRows`), shared by the panel's Components tab, the Elements pane and the Sources pane.
- `TimelineConfig.recording` is read by every surface that reads the Timeline config.

## Spike quality gaps

Read from `git show 20b163f1` (backlog "## Round 57"); each is closed by this change unless it says otherwise:

1. Causes exist only while the Timeline records: the listeners and the bus tap are patched only then, and `updates.ts` reads `timeline.cause()`. Closed in the UI by D7 (the section says so); recording causes without the Timeline is not built.
2. The cause is a label (`title + target`), not a row: no row id, no link, two equal clicks cannot be told apart. Closed by D2.
3. The cause is cleared by `setTimeout(0)`: a second event dispatched before the timer runs (key sequences, a quick second click, an app timer queued earlier) is filed under the first cause and never becomes its own. Closed by D3, decided by D1.
4. `causedBy` sits in `detail`, so the Event property list and Copy show a raw `causedBy` key. Closed by D2 (own field) and D5.
5. `.recent-update-cause` has no CSS rule, so "after …" renders unstyled. Closed by D6.
6. Nothing reaches `update-counts` `last`, profiler activities, `tree-changed`, store actions or the Messaging log. D4 adds `update-counts` only; the rest is the backlog row "Update causes, part 2".
7. Lost after a timer, `fetch` or `await` (the spike's own `shortcut:` comment); needs `AsyncContext` (Waiting 10). Not built.
8. No per-binding carry (`handleChange`): a write scheduled in a later task by a binding of the cause shows none. Not built; part 2 row.
9. Nested causes are not chained: a publish inside a click names the click, but the row does not show it was itself caused. Closed by D3 (one parent level).
10. No spec, no guide or Antora text, and the e2e adds three lines to one Aurelia 2 spec, none on Aurelia 1. Closed by this change's spec deltas, tasks 5 and 6.

## Decisions

**D1 Measure first (task 1), before any product edit.** On both fixtures (built, spare ports, real DevTools through `e2e/helpers/devtools-cdp.ts`), with the spike's mechanism re-created in a scratch build (never in the user's `dist/`): (a) how often a second top-level cause row (event, publish or navigation not nested in another handler) is pushed before the spike's `setTimeout(0)` fires, for a key sequence typed with `keyboard.type` into a bound input, a double click, and two clicks dispatched in one task; (b) whether every binding write of a click and of a publish lands before the next task (Aurelia 2 and Aurelia 1 queue writes as microtasks; confirm on both fixtures, including a `queueTask` write); (c) the cost of holding the cause per task: bytes per held cause (`{ rowId, label, parent }` strings, no row object) and the time of `push()` with and without cause tracking over 1000 rows. Record in Results. If (a) shows no overtaking on either fixture, D3 still applies (the rule is needed for events dispatched in one task) but the Results say so; if (b) finds writes after the next task, the shortcut in D3 names them.

**D2 Shape.** `src/shared/types.ts`: `export interface UpdateCause { rowId: string; label: string; parent?: string }`; `TimelineRow.cause?: UpdateCause`; `RecentUpdate.cause?: UpdateCause` (so `UpdateCountsPayload.last` carries it through `Omit<RecentUpdate, 't'>`). `label` is the row's title plus its target or channel (`click button.save`, `publish users:added`), at most 80 characters. Nothing goes into `detail`. The hook holds strings only, no reference to the causing row object, so a dropped row is freed.

**D3 Start and end of a cause.** In `timeline.ts`, one `depth` counter that the `handleEvent` and `publish` wrappers raise around `orig.apply` (and lower in `finally`). In `push()`: a row of the events, event-bus or navigation layer pushed at `depth === 0` always starts a new cause (`{ rowId, label }`), replacing any cause still held, so a second event in the same task or before a timer is never filed under the first (gap 3). A cause-layer row pushed at `depth > 0` carries the current cause and, for the rows after it in that handler, becomes the cause with `parent` set to the outer label (one level only; a deeper row keeps the first parent). Every other row pushed while a cause is held gets `cause`. The cause ends when the next task starts: the hook schedules one `setTimeout(0)` per started cause that clears it if it is still the same object (kept from the spike as the end marker; the depth rule above removes its overtaking problem). Shortcut comment: a cause lasts until the next task, so work after a timer, `fetch` or `await` shows none; upgrade with `AsyncContext` (Waiting 10).

**D4 Binding writes.** `updates.ts` gets `cause?: () => UpdateCause | undefined` in its deps (wired in `install.ts` to `timeline.cause()`); `record()` stores it on the ring entry only when present; `recent()` returns it; `last` in `update-counts` carries the newest entry's cause. The tree badge title (`countBadge` in `src/panel/tabs/components-tab.ts`, built from `last`) appends " after <label>".

**D5 Event detail.** `timeline-tab`: below the Event section's property list one line "Caused by <label>" (with " ← <parent>" when set). It is a link (`nav-action` style link button, Components-header button rules) that selects the causing row through the existing selection path when `rowId` is still in the panel's buffer, and plain text "Caused by <label> (no longer in the Timeline)" when it is not. `cause` is not part of the property list or of Copy (it is not in `detail`; Copy keeps its current fields). A getter `causeText` / `causeRowPresent` in the view model, no template expression.

**D6 Recent updates.** `inspector-view`: each entry shows " after <label>". In the Aurelia panel the label is a link that calls a new optional shell method `showTimelineRow(rowId)` (next to `showTimelineAt` in `panel-app.ts`: switch to the Timeline and select the row, or show the moment `t` of the update when the row is gone); in the Elements and Sources panes, whose shells do not offer it, it is plain text. One rule `.recent-update-cause` in `src/sidebar/styles/reactivity.css` (where the other `.recent-update` rules live) (muted colour token, no new colour).

**D7 Not recording hint.** When the inspector shows recent updates and the Timeline config (already read through `configureTimeline()` / the snapshot config, no new eval per frame) says `recording: false`, the section shows once, above the list, "Record the Timeline to see what caused each update." Nothing else changes while not recording.

**D8 Not done.** Causes without a Timeline recording; across timers, `fetch` or `await`; per binding (`handleChange`); on profiler activities, `tree-changed`, store actions or the Messaging log (part 2 row); chains deeper than one parent; old → new values.

## New types

`UpdateCause`; `TimelineRow.cause`; `RecentUpdate.cause` (and so `UpdateCountsPayload.last[*].cause`); optional shell method `showTimelineRow(rowId: string)` on the inspector's shell interface.

## Risks

- A cause string per row adds bytes to each row in the buffer and in the stream (about 40 to 120 bytes); measured in D1 (c) and the soak (buffers at their caps, 0 stale rows).
- An app that dispatches a synthetic event inside a handler (`el.click()` in a click handler) gets a nested cause, which is correct.

## Results

**D1, measured 2026-12-17** on the built fixtures (v2 on 4192, v1 on 4175, headless Chromium through Playwright), with the spike's mechanism re-created as a capture listener per event type in a scratch spec (a cause starts when none is held and a `setTimeout(0)` clears it), never in `dist/`. Same numbers on Aurelia 2 and Aurelia 1.

(a) Overtaking, counted only for the event types that are rows (the fixtures bind `click` only; `keydown` added to stand for a key handler):

| Input | Causes started | Events filed under an earlier cause |
|---|---|---|
| 20 double clicks | 20 | 20 (every second click) |
| 20 single clicks with Playwright `click()` | 20 | 0 |
| 20 × two `el.click()` in one task | 20 | 20 |
| 55 keys typed with no delay | 3 to 4 | 51 to 52 |
| 55 keys typed 30 ms apart | 55 | 0 |

So the spike's timer is overtaken by every double click, by every pair of events in one task and by fast key input; only input with gaps of a few ms is safe. D3 (a top-level row always starts its own cause) is needed and stays as designed.

(b) Binding writes: a `MutationObserver` saw 40 of 40 (double clicks) and 20 of 20 (clicks, one-task pairs) DOM writes before the next task on both fixtures, none after. Aurelia 2 `queueTask` runs on a resolved promise (`requestRun` in `@aurelia/runtime`), so it is a microtask too; only `queueAsyncTask` with a delay runs in a later task and shows no cause (covered by the D3 shortcut).

(c) Cost: the hook holds one `{ rowId, label }` object per started cause, and the rows of the task share it by reference (no copy per row). In the stream a cause adds 48 bytes of JSON for `click button.save`, at most about 130 with an 80-character label and a parent. 1000 clicks that each publish twice (3000 rows) took a median of 1.8 to 2.1 ms with causes and 2.0 to 3.4 ms on `92615b3b` (`bun`, 7 runs): no difference above noise. One `setTimeout` per task at most (not one per cause, as in the spike): any timer runs after the task and its microtasks, so one is enough.

Also found: a timer the hook starts under `jest.useFakeTimers()` and that `clearAllTimers` drops stops later real timers in the same `bun test` run, so `tests/hook-attach.spec.ts` now runs pending fake timers before it clears them.

**Task 6, sizes (developer, 2026-12-17):** `build/hook.js` 245,190 bytes, up 648 from 244,542 on `92615b3b` (the same hook source as `ea3d813d`); `build/prehook.js` 3,737 bytes, unchanged and under 3,840. `HOOK_MEASURE` A/B against `ea3d813d` is left to QA.
