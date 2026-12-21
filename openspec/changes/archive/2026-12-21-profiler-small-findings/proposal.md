## Why

Round 82, user decision 2026-12-21: top findings 2.1 and 2.6 and the remaining Profiler small findings 3.36, 3.38 and 3.39 of `docs/team/tab-review-2026-12-21.md` (3.34, 3.35, 3.37 and 3.40 were built in round 81), plus the round 82 noise pass NP1-NP3 (`docs/team/backlog.md` "Round 82").

## What Changes

- 2.1 Hook and router-hook rows name their component: "user-detail loading()" (`rowName`), wherever the row name shows (Waterfall, Ranked, detail, aria labels). A hook without a component name keeps "loading()".
- 2.6 An activity whose longest frame is longer than the activity itself shows "302 ms frame" in the warn colour after its time, and its aria-label and title add ", longest frame 302 ms". Activities without such a frame show nothing new (NP1).
- 3.38 One "Longest script" format in the Long frames list and the slow interaction detail: "Longest script: <name> (<ms>)". When Chrome names an element handler (`BUTTON.onclick`) and the activity was started by an Aurelia event, the name is the activity's trigger ("click → slowClick()"). The Long frames line becomes "302 ms frame · Longest script: …"; blocking time and the file move into the line's title (NP2).
- 3.36 At the narrow dock, Zoom out and Fit show only while zoomed; at other widths they stay, disabled at 1× (NP3).
- 3.39 Compare: a row without a component leaves the Component cell blank, not "–" (text column; number columns keep "–" per `devtools-panel` "Panel words").

## Capabilities

### Modified Capabilities
- `profiler-tab-ui`: row names, activity rows, long frame lines, narrow zoom buttons, Differences table.

## Impact

`src/shared/profile.ts` (`rowName`), `src/panel/tabs/profiler-tab.*`, `profiler-waterfall.*`, `src/panel/profile-compare.ts`, unit specs, e2e texts that read "loading()" rows, "longest script" and the Compare table, docs lines. 0 hook bytes (span `name` and `frames` are already in the profile). Saved profiles load unchanged. Aurelia 1 and 2 alike; Aurelia 1 has no long-frame difference.
