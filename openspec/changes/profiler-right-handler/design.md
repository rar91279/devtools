## Context
Checked at HEAD: `scriptText` (`src/shared/profile.ts:75`) replaces every name ending in `.on<event>` by the activity's trigger. `interactionDetail` (`profiler-tab.ts:995`) takes the first activity that overlaps and counts all its updates.

A script in the profile has no start time, so the panel can compare only the interaction (its start plus input delay is when the first listener ran) with the activity's start. `aurelia_profiler` hands out `trigger` as it is and has the same wrong hint.

## Verify first
- Drive two clicks 30, 60 and 90 ms apart and one 150 ms later; write down the starts of activity and interaction, and set the tolerance from them (`SLACK_MS` is 1).
- Drive the wrong "Updated:" list; it was only read in code.

## Decisions
- A slow interaction names the handler when its first listener ran when the activity started. Else, and when the script's name would only repeat the click of the heading, the line goes.
- A long frame reads `click on button "Slow click" (301 ms)` when a slow interaction covers it, else Chrome's own name, `BUTTON.onclick (301 ms)`.
- The activity reads `click → increment() and more` only when a later interaction in it caused a long frame.
- "Updated:" counts update and activation spans that end after the interaction's start; "Show activity" picks the activity that holds that start, else the first that overlaps after it.
- All of it in `src/shared/profile.ts`, so `aurelia_profiler` gives the same trigger words. `hook-agents.js` has 345 bytes left: measure first; expected about 150.

## Known limit
Two events in the same animation frame can still be mixed up until `profiler-true-handler`.
