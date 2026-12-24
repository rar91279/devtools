## Why
User request, 2026-12-24: "i find how angular dev tools has implemented search in panes much more as ours, it seems to be much cleaner integrated into tree widget, could we adapt this concept too?" and "if you do that propagate to all panes having search". Our fields are pills among other buttons, each tab in its own place, and their match count stands far away in the status bar.

## What Changes
- One shared search row is the first line of every tree and list that can be searched: full width, no box, a magnifier in line with the first column, one hairline.
- While it has text, its right end shows the count, previous and next where the search steps, and "Clear text".
- The count leaves the status bar. Announcements and `aria-describedby` stay.
- Buttons that shared the line with a field move to the end of the row or stay in the tab's toolbar. No function is removed.

Query words, shortcuts, saved texts, the regex toggle and what a search shows are unchanged. Aurelia 1 and Aurelia 2.

## Capabilities
### Modified Capabilities
- `ui-theme`: one search row instead of the pill.
- `ui-states`: toolbar order without a filter.
- `devtools-panel`: match counts in the search row.
- `component-inspector`, `component-tree-ui`, `component-update-highlighting`, `i18n-tab`, `messaging-tab`, `panel-router-tab`, `profiler-tab-ui`, `resources-tab`, `services-tab`, `store-tab`, `timeline-tab-ui`: place of field, count and buttons.

## Impact
`src/sidebar/components/search-row.*`, `src/sidebar/styles/search.css`, the tab templates and the inspector. 0 hook bytes, no new permission, no dependency.
