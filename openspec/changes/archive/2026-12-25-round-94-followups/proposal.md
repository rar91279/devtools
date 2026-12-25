## Why
Round 94 QA and its ponytail review left small findings. Feature: carry-over, round 95 item 0 (`docs/team/roadmap.md`, "Open from round 94"). Depends on: nothing. The graph texts are in `reactivity-graph-readable`, high contrast in `high-contrast`, "Not in use" in `quiet-bars`, the lost selection in `selection-after-slow-reload`.

## What Changes
- Problems and Timeline: the counts in the chips stand in parentheses, "Errors (2)", as behind section titles.
- Problems: Sources and Editor align left when they wrap onto their own line.
- Startup: one bar colour for every step; the progress line stays after Stop until the page has answered; the panel reads the tree only when it changed.
- i18n: the column menu offers "Untranslated in" only where the column can show.
- One helper builds the saved profile object.

Aurelia 1 and 2 alike.

## Capabilities
### Modified Capabilities
- `problems-tab`, `timeline-tab-ui`, `component-startup`, `i18n-tab`, `profiler-tab-ui`.

## Impact
`problems-tab.*`, `timeline-tab.ts`, `startup-line.css`, `startup-measure.ts`, `components-tab.*`, `i18n-tab.*`, `column-menu.*`, `profile-file.ts`, `profiler-tab.ts`. 0 hook bytes.
