## Why

Apps wrap components in layout or library elements (`ux-*`, `md-*`, `*-wrapper`) that bury the components the user cares about. The tree can hide Aurelia's own elements, template controllers and attributes, but not the app's own noise, and the `-word` search qualifier lasts only for one search. Closes backlog #74.

Roadmap feature id: `tree-name-rules` (roadmap "Next: round 30", item 6). Dependencies: `v1-require-as-names` (the rule also matches the tag it adds).

## What Changes

- Settings → Components tree gains **Hide components whose name matches**: a checkbox that turns the rule on and off and one text field, a case-insensitive regular expression, empty by default.
- Matching rows are hidden like the existing tree settings: their children move up to the nearest shown row. The rule matches the row's name and its written tag (item 1).
- The "hidden by a tree setting" note's Show it turns the rule off (the text is kept).
- An invalid expression shows "Not a valid regular expression" under the field and hides nothing.
- Panel and Elements pane share the setting, as the other tree settings do. Aurelia 1 and Aurelia 2 alike (panel code).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-settings`: ADDED "Name rule in the Components tree group".
- `component-tree-ui`: ADDED "Rows hidden by the name rule".

## Impact

`src/sidebar/preferences.ts` (`TreeHide`, `SHOW_ALL_ROWS`, `parseTreeHide`), `src/panel/tabs/components-tab.ts` (`hideFlagOf`, `hiddenRowIds`, `hiddenIds`, `showSelection`), `src/sidebar/components/settings-page.ts|html`, `src/sidebar/devtools-shell.ts` (`treeHideAnnouncement`), settings styles, unit tests, e2e on both fixtures (and the settings-order list in `performance-track.spec.ts`), guide Settings and Components, Antora `settings.adoc`. No hook change, no permission, dependency or pre-hook byte. Not a recording path.
