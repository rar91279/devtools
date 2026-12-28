## Why

Feature R99/13 (group 5, audit 9, other points, and round 98 QA, M). Build after R99/12 (same style files).

Single places start at another edge, have other gaps or another look than their neighbours. The list is measured; each is small.

## What Changes

- Command palette: the blue line of the other search fields instead of a pink box.
- Timeline chips do not touch the line above when they wrap.
- Detail head in a narrow pane: the state is cut before the name.
- Facts, labels in Publish and Dispatch, and the Memory table stand on the common edge with the common gaps.
- The component header has the gaps, the right edge and the font of the other heads.
- The recording text of the Profiler keeps its distance to the edge.
- One gap before a colon, one style of form field.
- Shortcuts page: "Keys" and "Action" once, group titles stand out.
- "Reset columns", "Used on page" in i18n and "Check for leaks" start where their neighbours start.
- From round 98: list text starts at 10 px in Profiler, Memory and i18n too; the toolbar of Problems has gaps of 2 px; the record button is called "Record" for a screen reader everywhere; no white left edge in high contrast in the lists of Timeline and Plugins.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `devtools-panel`: One edge and one field style; One name for Record; Component header like the other heads
- `devtools-settings`: Shortcuts page heads its groups; Keyboard shortcuts view
- `timeline-tab-ui`: Timeline toolbar; Hook config synced on show
- `ui-states`: One position for empty texts
- `ui-theme`: Marks and lines in forced colours

## Impact

- `src/sidebar/styles/*.css`, `src/panel/**/*.css`, `settings-page.html`, `timeline-tab.html`
- Bytes: 0 in the hook files.
