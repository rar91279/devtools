# Design

## Context

`profiler.ts` starts and stops wrappers with `startProfiling`/`stopProfiling` and returns `ProfileSnapshotV3`. `requests.ts` already uses `page.PerformanceObserver` with a feature check. The Activities list ends with a pseudo option "Other requests (<n>)" that shows a list of rows in the waterfall area; that is the pattern reused here.

## Decisions

**D1 Observe only while recording.** `startProfiling` creates, when `PerformanceObserver.supportedEntryTypes` has them, one observer `{ type: 'event', durationThreshold: 200 }` and one `{ type: 'long-animation-frame' }` (no `buffered`). `stopProfiling` calls `takeRecords()` and disconnects both. Not supported: no observer and no field.

**D2 Interaction.** Entries with `interactionId > 0` grouped by `interactionId`; the longest entry wins. `SlowInteraction = { type, target, componentId?, componentName?, start, duration, inputDelay, processing, presentation, script? }` with `inputDelay = processingStart - startTime`, `processing = processingEnd - processingStart`, `presentation = startTime + duration - processingEnd`. `target` is `<tag> "<text up to 40 chars>"` (text from `aria-label`, else `textContent` trimmed), the owner through the hook's existing closest-component lookup. At most 100 per recording, the longest kept.

**D3 Script.** The `long-animation-frame` entry whose span covers `processingStart` gives `scripts[]`; the longest `script` gives `script = { name: sourceFunctionName || invoker, url: sourceURL, charPosition: sourceCharPosition, duration }`. Open in Sources maps the char position to line and column from the resource content (`inspectedWindow.getResources` → `getContent`); unavailable: line 1.

**D4 Activities option.** "Slow interactions (<n>)" after "Other requests (<n>)", only when `n > 0`. Selecting it shows a `role=tree` "Slow interactions" with one row per interaction in time order, named "<type> on <target>, <ms> ms", with one bar in three parts (input delay hatched, processing solid, presentation light), using the waterfall's scale and colours from the tokens.

**D5 Detail.** Selected row lines: "<type> on <target> in <component>" (without " in …" when no owner); "<total> ms: input delay <a> ms, processing <b> ms, presentation <c> ms"; with a script "Longest script: <name> in <file> (<ms> ms)"; with an overlapping activity "Updated: <names with ×n>" from its update and activate spans. Actions: "Show activity" (selects the activity whose time range contains `start`), "Select in Components" (owner), "Open in Sources" (script). A loaded profile disables Select in Components and Open in Sources (round 13 rule).

**D6 File.** `interactions` is optional in `ProfileSnapshotV3`; the save format stays version 1; `parseProfileFile` checks it when present (array of objects with string `type`, numeric `start`, `duration`).

**D7 Fixture.** v2 `app.html` gets a button "Slow click" (`class="slow-click-btn"`) whose handler busy-waits 300 ms and then increments `counter`.

## Copy

- Option: "Slow interactions (2)".
- Row name: "click on button "Slow click", 312 ms".
- Lines: "click on button "Slow click" in app"; "312 ms: input delay 4 ms, processing 300 ms, presentation 8 ms"; "Longest script: slowClick in app.ts (298 ms)"; "Updated: app, counter ×2".
- Buttons: "Show activity", "Select in Components", "Open in Sources".
- User guide sentence: "Slow interactions lists every click, key press or tap during the recording that took 200 ms or more until the next paint, the same measure Chrome uses for Interaction to Next Paint."

## Risks

| Risk | Mitigation |
|---|---|
| Headless Chrome reports no Event Timing for synthetic input | Playwright clicks are trusted input; if the e2e sees none, the e2e runs inside real DevTools (`-devtools` spec) and the unit tests cover the logic |
| Cross-origin scripts give empty `sourceURL` | the Longest script line is left out |
| Busy-wait in the fixture slows other tests | the button is only clicked by this test |
