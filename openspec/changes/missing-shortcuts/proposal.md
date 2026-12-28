## Why

Feature R99/9 (group 3, audit 8, second part, M). Build after R99/6 and R99/7 (same key handlers).

Some places miss the key or click that the same thing has elsewhere, and the shortcut table is wrong in three places.

## What Changes

- Ctrl+E presses Pause and Resume in Messaging and Store.
- A double-click on a problem does what Alt+Enter does.
- Ctrl+F reaches the search of the Elements pane from outside the inspector.
- "More tabs" has Home and End.
- Every divider resets with Enter; Home goes to the smallest size.
- Values in Scope chain have Copy and Log to console (Alt+L).
- The shortcut table is right. Ten buttons keep their visible words in the name for screen readers.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `devtools-panel`: Names hold the visible words; A key presses the visible button; More tabs menu
- `problems-tab`: Double-click on a problem
- `elements-sidebar`: Find key in the whole pane
- `table-columns`: Keyboard resize
- `component-inspector`: Scope chain section; Show the component's route in the Router; Evaluate with one button
- `component-tree-ui`: Still activating toggle; Show a hidden selection
- `panel-router-tab`: Check match
- `profiler-tab-ui`: Show in Timeline from the Profiler
- `store-tab`: Show an action in the Timeline; Pin a state path; Pause and resume
- `timeline-tab-ui`: Show in Profiler

## Impact

- `src/shared/shortcuts.ts`, `src/sidebar/button-keys.ts`, `messaging-tab.html`, `store-tab.html`, `problems-tab.html`, `sidebar-app.html`, `tab-bar.ts`, `column-handle.ts`, `inspector-view.html`
- Bytes: 0 in the hook files.
