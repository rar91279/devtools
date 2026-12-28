## Why

Feature R99/19 (group 7, user, assessment section 1, M). Depends on R99/18.

"Where is `discount` in this picture, and what hangs on it?" Today the user reads through a list of properties and loses the whole picture, or drags and reads. Ctrl+F goes to the search of the tab behind the dialog.

## What Changes

- The shared search row "Find in graph" under the bar of the big dialog. It finds and steps and hides nothing.
- Shown by itself above 20 boxes; below that Ctrl+F or / opens it.
- Matches get a background of their own, `--graph-match`; Enter and Shift+Enter step.
- Above 300 boxes it searches all names and Enter opens the chain that holds the match.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `reactivity-graph`: Find in graph; Steps of Find in graph; Find in a graph too large to draw; Find survives a refresh; Closing the graph
- `devtools-panel`: One Find shortcut
- `ui-theme`: Filter field text

## Impact

- `src/panel/reactivity-graph/*`, `src/sidebar/components/search-row.ts`
- Bytes: 0 in the hook files.
