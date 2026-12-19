## Context

Code read on HEAD `d22b03f7`.

- `src/hook/subscribe-recorder.ts` `recordSubscriptions(proto, subscriptions, stack)` stores `{ callback, stack, once? }` per subscribed callback (WeakMap).
- `src/hook/message-log.ts` `describe(fn)` builds a `MessagingListener` (`label`, `bound`, `site` as `file:line`, `once`, `sourceless`) from that record; `delivered(fn)` caches it per callback for Received by rows; `functionRow` in `messaging.ts` uses `describe` for the Subscribers list. `ownerId`/`ownerName` exist on `MessagingListener` and are set today only for signal rows.
- `src/hook/timeline.ts` keeps `current` (the custom element whose lifecycle or recorded handler runs) through `swap`; the v2 lifecycle wrapper always runs because `deps.onError` is set; the v1 wrapper (`v1-timeline.ts:128`) swaps too. `cause()` returns the held cause while the Timeline records.
- `src/hook/profiler.ts` `activityAt(t, trigger)` opens an activity; `Activity` (types.ts:818) has `index`, `start`, `end`, `trigger`, `spans`.
- `src/hook/timeline.ts` `spanLifecycle` writes the Components track entry with `properties` component, hook, id, parent.
- The Messaging subscriber detail already has "Select in Components" (owner id) and Open in Sources; `debugHost.openSourceSite(site)` opens a `SourceSite`.

## Verify first

1. Known cases: the root `app` subscribes to `CounterChanged` in its constructor (before any activate, so no owner); v2 `about-page` and v1 `message-log` subscribe in `attached`, which may run after an awaited (routed) activation and so outside the wrapper. On both fixtures: list each fixture subscription (channel, where it subscribes: constructor, field initialiser, `binding`/`attached`, or later) and the owner the `current` rule gives. A subscription made in a constructor of a component created inside a parent's activation gets that parent: count such cases and record them in Results. The recorder cannot tell a constructor subscribe from a hook subscribe, so a wrongly named fixture subscriber is not fixed here: the D2 title states the rule ("Subscribed while <name>'s lifecycle ran") and the case goes to the backlog with its count.
2. Check that a click that starts a Profiler activity while the Timeline records gives the activity the click's cause on both fixtures (the activity opens in the click's task).

## Decisions

**D1 Owner and site (hook, about 180 bytes).** `TimelineApi.owner()` returns `current` (the controller) or undefined. `recordSubscriptions` takes a fourth argument `owner: () => object | undefined` and stores `ownerId` and `ownerName` (strings, through `getInstanceId` and `componentName`) in the record at subscribe time, never the controller. `describe` copies `ownerId`/`ownerName` and sets `src` to the parsed `SourceSite` beside the `site` label. The `delivered` cache keeps working (the record never changes).

**D2 Received by (panel).** Each row: label, site, kind as today, then a `link-btn` "Select <ownerName> in Components" (title "Subscribed while <ownerName>'s lifecycle ran") when `ownerId` is set, and the existing icon-style Open in Sources button when `src` is set, calling `debugHost.openSourceSite(src)`. A gone owner announces "Component was detached" as Select in Components does today.

**D3 Activity cause (hook).** `ProfilerDeps.cause?: () => UpdateCause | undefined` (install passes `() => timeline.cause()`; the profiler is created first, so the closure reads `timeline` later). `activityAt` stores it on a new activity; `close` copies it to `Activity.cause`.

**D4 Track entry cause (hook).** `spanLifecycle` adds `properties.cause = cause.label` when `cause()` answers. Strings only, as the track requires.

**D5 Profiler detail (panel).** One line under the activity header: "Caused by <label>" (`link-btn`, `shell.showTimelineRow(cause.rowId, activity.start)`) plus " ← <parent>"; a loaded profile file shows the line as text.

**D6 Byte budget.** D1 180 (stop line 360), D3 + D4 120 (stop line 240). Measured after D1 and after D4. If the remaining budget is below 1.5 times the next estimate, look for a cut without behaviour change first, else stop D3/D4, record their measured or estimated cost in the backlog and say so.

New `types.ts`: `MessagingListener.src?: SourceSite`; `Activity.cause?: UpdateCause`. Contracts (architecture.md section 4): no new method; fields on existing pull answers.

## Results

**Verify first 1 (settled by reading code, not a run; QA's e2e confirms).** Fixture subscriptions and the owner the `current` rule gives:

| Fixture | Subscriber | Where | Owner |
| --- | --- | --- | --- |
| v2 | `app` `CounterChanged`, `wizard:step` | constructor (root, before any activate) | none |
| v2 | `about-page` `counter:changed`, `about:ready` | `attached` | `about-page` when its `attached` runs inside its own activate call; none if a child's async activation finishes it in a later microtask (QA's e2e names which) |
| v2 | `leaky-panel` `leaky:ping`, `service-scope` `scope:ping` | `binding` | the element itself |
| v2 | `second-app` `second:ping` | `binding` | `second-app` |
| v1 | `app` `CounterChanged`, `wizard:step` | constructor | none |
| v1 | `message-log` `counter:changed`, `about:ready` | `attached` (the v1 patch swaps around `attached` itself) | `message-log` |
| v1 | `leaky-panel`, `service-scope`, `second-app` | `bind` | the element itself |
| v1 | `leaky-page` `leaky:ping` | router `activate` (not a controller hook) | none, or the routed parent's element if it runs inside one |

Constructor subscriptions of a child created inside its parent's activation: 0 on both fixtures. The rule is stated in the link's title and the guide.

Owners exist only for subscriptions made while the hook is attached: before that the pre-hook records the site but no owner.

**Verify first 2 (settled by reading code).** The timeline's event wrapper called `profiler.event` before `recordEvent` set the cause, so the activity a click opened had no cause. The call now comes after `recordEvent` (0 bytes); the unit test "Click starts an activity" covers it. Aurelia 1 activities open through `enter`/`begin` inside the handler, after the cause is set.

**Deviation D1.** `recordSubscriptions` is unchanged: the pre-hook patches `subscribe` first and `wrapOnce` never replaces that patch, so a fourth argument would never reach a page with the pre-hook. The message log instead wraps `set` on the shared subscription map (both recorders write through it) and adds `componentId`/`componentName` from `timeline.owner()` (which returns `componentOf(current)`); `describe` maps them to `ownerId`/`ownerName` and sets `src` beside `site`. 0 pre-hook bytes.

**Deviation D2.** A gone owner gets the Components tab's own notice ("This component is no longer on the page."), as every other Select-in-Components link does, not a second check in Messaging. The Sources control is the shared `nav-action` (compact).

**D5.** The line sits above the waterfall (there is no activity header); the link passes `timeOrigin + start` so the Timeline's moment fallback lands on the activity when the buffer dropped the row.

**Bytes.** `build/hook.js` 248,096 → 248,316 after D1 + D4 (+220, stop line 360), → 248,381 after D3 (+65, stop line 240). Total +285; 1,419 bytes left under 249,800. Pre-hook 3,714 and hook-plugins.js 14,661 unchanged.
