## Why

Users who want to know why an Aurelia app is slow have no profiler: the panel Timeline lists events but not their cost next to the browser's own work. Chrome 128+ lets a page add its own tracks to the Performance panel through `performance.measure` with `detail.devtools`. Angular DevTools uses this for its "Show Angular in the Chrome Performance panel" setting. The spike (`docs/team/aurelia-capabilities.md` §13.3) confirmed the API works with the patches we already ship. That gives users a flame chart of component activation, navigations, dispatches and handlers inside Chrome's real profiler, at a fraction of the cost of the deferred in-panel profiler.

Roadmap feature id: `performance-track` (item 3 of "Next: inspired by Angular DevTools" in `docs/team/roadmap.md`; A2 / P11 in `docs/team/angular-devtools-analysis.md`).
Dependencies: `app-timeline-tab` / `timeline-recording` (the `wrapOnce` patches in `src/hook/timeline.ts`), `devtools-settings` (settings popover, `readPref`/`writePref`, storage-event sync), `state-store-inspection` (store attach in `src/hook/store.ts`). Nothing is pushed to the UI, so `hook-event-stream` is not involved. `update-highlighting` (design D5, D6): its pref-to-hook table in `devtools.ts` and its DevTools-closed signal are reused here, so this change is implemented after it, or builds those two pieces first if it lands first.

## What Changes

- A new setting "Show Aurelia in the Performance panel" in the existing settings popover of both the panel and the Elements sidebar. It is off by default, stored under `au-devtools.performanceTrack`, synced between surfaces through the `storage` event, and has a help line that tells users to turn on "Show custom tracks" in Chrome. It has states for unsupported Chrome (< 128, `aria-disabled`), hook errors (revert, `role=alert`, pref not written) and Aurelia 1 (only navigation). There is no keyboard shortcut, on purpose (UX §4).
- A new hook method `configurePerformanceTrack({ enabled })` that returns the hook's real state. The shell sends the flag on toggle to get the status or error. `devtools.ts` applies the stored `au-devtools.performanceTrack` after every hook (re)install and on `storage` events, through the same table update-highlighting adds (its D5), so the track survives navigation with no surface open. The hook switches the track off when DevTools closes (update-highlighting D6 signal).
- A new hook module `src/hook/performance-track.ts`. While the flag is on, it emits `performance.measure` entries with numeric `start`/`end` and `detail.devtools = { dataType: 'track-entry', trackGroup: 'Aurelia', track, color, tooltipText, properties }`, and clears each measure right after it is created. There are five tracks:
  - Events: an event handler from call to return, labelled `click → increment()`.
  - Components: custom element `activate`/`deactivate` until the returned promise settles, labelled `counter activate`.
  - Router: from `navigation-start` to end/cancel/error, labelled with the path, with `✕` on failure.
  - Store: a `@aurelia/state` dispatch from call to return or settle, labelled with the action type.
  - Messages: a zero-width entry at event-aggregator publish, labelled with the channel.
- The existing Timeline patches (`handleEvent`, `publish`, `activate`/`deactivate`, history) are installed when either Timeline recording or the performance track needs them. Each patched call does one flag check while both are off. Timeline recording and the track stay independent switches.
- Labels lead with the name (`counter activate`). This replaces the analysis hint `counter#activate`, and the track sits in `trackGroup: 'Aurelia'`, so the analysis hint `track === 'Aurelia'` becomes `trackGroup === 'Aurelia'`.
- Aurelia 1: Router entries only. They are zero-width entries from the history patch, labelled with the new path.

Out of scope: an in-panel flame graph (`profiler-tab`, A6), starting or stopping Chrome's recorder, export, a gear badge while the track is on, a keyboard shortcut, and `console.timeStamp` (Chrome 134+, not observable from tests).

## Capabilities

### New Capabilities
- `performance-track`: the opt-in Chrome Performance panel track. It covers the hook contract (`configurePerformanceTrack`), the entry format per track, the flag-only cost while off, measure clearing, re-applying after navigation, switching off when DevTools closes, the setting row and its states, and Aurelia 1 behaviour.

### Modified Capabilities
- `devtools-settings`: the settings dialog gains the "Show Aurelia in the Performance panel" checkbox. This change owns the combined MODIFIED "Settings dialog from the gear" delta, which lists every checkbox including update-highlighting's "Flash components on update"; update-highlighting adds its row as an ADDED requirement only and does not modify the gear requirement.

## Impact

- Hook: new `src/hook/performance-track.ts`. `src/hook/timeline.ts` gets a shared patch gate and calls into the track, `src/hook/store.ts` wraps `dispatch` on attached stores, and `src/hook/install.ts` exposes `configurePerformanceTrack`.
- Shared: `src/shared/types.ts` gets `PerformanceTrackConfig` and the optional `AureliaHooks.configurePerformanceTrack`.
- UI: `src/sidebar/sidebar-debug-host.ts` gets `configurePerformanceTrack`. `src/sidebar/devtools-shell.ts` gets the setting and the error state. `src/devtools/devtools.ts` gets a second row in the pref-to-hook table, and the hook's devtools-closed listener in `src/hook/install.ts` also turns the track off. `src/sidebar/components/settings-popover.ts|html` gets the new row. `src/sidebar/preferences.ts` gets `PREF_PERFORMANCE_TRACK`, and the help line reuses update-highlighting's `.setting-hint` rule in `src/sidebar/sidebar-app.css` (whichever change lands first adds it). There are no new components and no new tokens.
- Tests: new `tests/hook-performance-track.spec.ts`, plus additions to `tests/hook-timeline.spec.ts`, `tests/hook-store.spec.ts`, `tests/settings-popover.spec.ts`, `tests/preferences.spec.ts`, `tests/sidebar-debug-host.spec.ts`, `tests/panel-app.spec.ts`/`tests/sidebar-app.spec.ts`. New e2e `e2e/tests/performance-track.spec.ts` (bridged) and `e2e/tests/performance-track-devtools.spec.ts` (real DevTools over CDP).
- No new dependencies.
- v1 behaviour: the setting works on Aurelia 1, but only Router entries are emitted (same limit as the Timeline, §2.7). Components, Events, Store and Messages are "Not supported in this version" for v1.
