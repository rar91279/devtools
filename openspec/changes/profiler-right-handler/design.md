## Context
Checked at HEAD: `scriptText` (`src/shared/profile.ts:75`) replaces every name ending in `.on<event>` by the activity's trigger. `interactionDetail` (`profiler-tab.ts:995`) takes the first activity that overlaps and counts all its updates.

A script in the profile has no start time, so the panel can compare only the interaction (its start plus input delay is when the first listener ran) with the activity's start. `aurelia_profiler` hands out `trigger` as it is and has the same wrong hint.

## Verify first
- Not driven: only QA runs a browser (user, 2026-12-18). Both points follow from the code instead, and the new e2e spec drives them:
  - `profiler.event()` opens the activity right before the handler, on `performance.now()`, which is the clock of `processingStart`. So the activity of an interaction's own event begins between its first and last listener, and that of an earlier click before its first listener. The order decides, so no tolerance has to be measured; 0.2 ms cover Chrome's rounding to 0.1 ms.
  - `interactionDetail` counted every update span of the first activity that overlaps, also those that ended before the interaction.

## Decisions
- A slow interaction names the handler when its own event opened the activity: same event type, begun while its listeners ran, and a script without a file (Chrome gives none for a handler Aurelia binds). Else, and when the script's name would only repeat the click of the heading, the line goes.
- A long frame reads `click on button "Slow click" (301 ms)` when a slow interaction covers it, else Chrome's own name, `BUTTON.onclick (301 ms)`.
- The activity reads `click → increment() and more` only when a later interaction in it caused a long frame.
- "Updated:" counts update and activation spans that end after the interaction's start; "Show activity" picks the activity that holds that start, else the first that overlaps after it.
- All of it in `src/shared/profile.ts`, so `aurelia_profiler` gives the same trigger words. `hook-agents.js` has 345 bytes left: measure first; expected about 150; it took about 400. `rankComponents` no longer pulling in `sortRanked`, and one `filled` for all agent answers, made the room.

## Known limit
Until `profiler-true-handler`:
- Two events in the same animation frame can still be mixed up, and so can two Aurelia handlers of one event (a button in a clickable row).
- Typing: the handler of `input` runs after the `keydown` that Chrome measures, so the interaction has no "Longest script" line and the frame reads `INPUT.oninput`.
- A component has one update span per activity, which starts at its first update. One that updated before and after the interaction can be missing in "Updated:".

## Results
hook-agents.js 29,969 of 30,000 (was 29,655, 31 left). Unchanged: hook.js 257,924, hook-plugins.js 17,807, prehook.js 3,714.
