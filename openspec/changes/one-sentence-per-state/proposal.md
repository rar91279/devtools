## Why
The component that is gone has six wordings, internal text is on the screen, and `Couldn't` stands 11 times against `Could not` more than 60 times. Feature: round 98 item 19, audit groups 8 and 12. Depends on: items 13 to 18, which change the same templates.

## What Changes
- One constant per sentence in `src/shared`: `This component is no longer on the page.`, `The page did not answer. Reload the page.`, `Could not …`, `No <things> match "x".` with its button, `app` for application.
- Copy says success and failure everywhere, also for Ctrl+C in the Timeline.
- Small words: `to console`, `Esc`, `Filter channels and signals`, `Pause when it changes`, `Could not read the components that use it.` Zoom: out, in, Fit.

## Capabilities
### Modified Capabilities
- `component-highlight-ui`, `component-inspector`, `component-live-state`, `component-source-navigation`, `component-tree-ui`, `console-references`, `detection-status-ui`, `devtools-panel`, `elements-sidebar`, `messaging-tab`, `performance-track`, `profiler-tab-ui`, `property-watch-and-break`, `reactivity-graph`, `services-tab`, `store-tab`, `timeline-tab-ui`, `ui-states`, `ui-theme`.

## Impact
`src/shared/` (one module of sentences), nearly every template, `src/hook/` (the constant of item 0), many unit tests, e2e words and guide pages.
