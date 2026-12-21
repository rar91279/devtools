## Context

Read on HEAD `47100ab0`.

- `install.ts` `configureTimeline(cfg)` wraps `timeline.configure` and also wraps or unwraps `console.warn` and syncs plugin layers; the panel's Record calls it through the debug host. `RECORD_ON_START_KEY` arms "Reload and record"; not used here.
- `timeline-tab.ts` `adopt(config)` sets `recording` and the layer chips from every `getTimeline` pull; check when a pull happens while the panel is open and idle (Verify first 1).
- `agent-tools.ts` `profile()`: `own.on` marks the agent's recording; `installAgentTools` returns `stopProfiling` so any panel stop clears the claim.
- `timelineRows(deps, limit, secret, layer?)` already filters by `layer`; the schema has only `limit`; the row pick leaves out `componentId` and `detail`.
- Prototype of items 1-3 on HEAD (reverted): +1,891 bytes in total.

## Verify first

1. The panel's Timeline tab: after `configureTimeline({ recording: true })` from the page (no panel call), does the tab show Stop and the live rows without a user action? Read the pull triggers (pushes of new rows, visibility, timers). If it does not follow, the hook already sends a batch event for new rows: make the tab adopt the config on that event (smallest fix), and say so in the commit body.
2. A Stop in the panel goes through `hooks.configureTimeline({ recording: false })`: return a wrapped `configureTimeline` from `installAgentTools` (as `stopProfiling` is) so `recording: false` clears the agent's claim.
3. Spans: `Activity.spans` with `start`/`end`; `slowest` by `end - start`, any kind. Interactions: `ProfileSnapshotV3.interactions`.
4. Measure `build/hook.js`: at most +700.

## Decisions

**D1 One tool per recorder.** `aurelia_timeline { action }` mirrors `aurelia_profiler`; rows stay in `aurelia_timeline_rows`. `start` uses the layers the hook holds (the panel's choice), never changes them; when nothing is chosen the hook's defaults apply. No "Reload and record" from an agent.

**D2 Own recording only.** `stop` without the agent's `start` returns an `error` ("An agent did not start this recording. Stop it in the Aurelia panel."), like the Profiler. Any stop from the panel ends the claim.

**D3 Rows.** Pick `componentId` and `detail` too; `mask` already covers them. `layer` enum from `TIMELINE_LAYERS`. The not-recording note says "Start it with aurelia_timeline or in the Aurelia panel."

**D4 Profiler stop.** Per activity add `slowest` (one span, rounded ms like `ms`); add `interactions` only when there are any. Masked.

## Not done

- Choosing layers from the agent (the panel's chips decide; less to describe).
- Record on reload from an agent.
