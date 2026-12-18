## Why

User request, verbatim (2026-12-17): "add current spike to backlog (it works as mvp but not the quality i would have)". Roadmap "Next: round 57", order 1; backlog "## Round 57" item 1. Feature ids: `timeline-recording`, `timeline-tab-ui`, `component-update-highlighting` (recent updates, round 9). Depends on nothing new; the spike `spike/caused-by` (`20b163f1`) is a reference only and is never merged or cherry-picked.

The spike names the event, publish or navigation whose task made a Timeline row or a binding write. It proves the hook-to-UI path, but the cause is a label, not a row, it is cleared by a `setTimeout(0)` that a second event can overtake, it shows as a raw `causedBy` key, and it reaches neither `update-counts` nor any spec, guide or Aurelia 1 test (design "Spike quality gaps").

## What Changes

- A cause is a Timeline row: `{ rowId, label }`, with at most one `parent` label for a nested cause ("publish `x` ← click `button.save`"). A row of the events, event-bus or navigation layer that starts outside any other cause handler starts a new cause; it lasts until the next task, and a second top-level event always starts its own cause instead of being filed under the first.
- Later Timeline rows of the task carry it in a new `cause` field (not in `detail`), and binding writes recorded by update highlighting carry it in their recent updates and in `update-counts` `last`.
- Timeline Event detail shows "Caused by <label>" as a link that selects the causing row, or "Caused by <label> (no longer in the Timeline)" when the buffer dropped it. No `causedBy` key in the property list or in Copy.
- Recent updates show "after <label>": a link to that row in the Timeline in the Aurelia panel, plain text in the Elements and Sources panes. While the Timeline does not record, the section says once "Record the Timeline to see what caused each update". The tree badge title names the cause of the last update.

Aurelia 1: the same hook path (events, `EventAggregator` publish, router navigation rows exist on Aurelia 1, and binding writes are recorded by the v1 update highlighter); works the same.

## Capabilities

### Modified Capabilities
- `timeline-recording`: row causes.
- `timeline-tab-ui`: Caused by in Event detail.
- `component-update-highlighting`: causes on recent updates and update counts.

## Impact

- `src/hook/timeline.ts` (cause tracking, `cause()` accessor), `src/hook/updates.ts` (cause on recent updates and `last`), `src/hook/install.ts` (wiring), `src/shared/types.ts` (`UpdateCause`, `TimelineRow.cause`, `RecentUpdate.cause`), `src/panel/tabs/timeline-tab.ts|html` (Caused by line), `src/sidebar/components/inspector-view.ts|html` (after link, hint), `src/panel/panel-app.ts` (`showTimelineRow`), `src/sidebar/styles/` (one rule for the cause text), tree badge title (`components-tab.ts` `countBadge`).
- Unit tests for the hook and both views; real-DevTools e2e on both fixtures.
- `build/hook.js` grows by a few hundred bytes; `HOOK_MEASURE` A/B against `ea3d813d` in QA. The pre-hook is not touched. No new dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is not touched.
