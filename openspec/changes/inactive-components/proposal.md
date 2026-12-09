## Why

An `if` (Aurelia 1 and 2), a `switch` case and a `promise` branch keep the component they hid, with its state, ready to show again. The tree shows nothing of it, so a user who sees a component "still in memory", or whose hidden form comes back with its old values, cannot see why. Closes backlog #63.

Roadmap feature id: `inactive-components` (roadmap "Next: round 29", item 2). Dependencies: `components-search-cost` first (both change `tree-view.ts` and `components-tab.ts`; this item measures against its result).

## What Changes

- A fourth checkbox **Show hidden (cached) components** in the panel's Settings "Components tree" group, off by default, kept across sessions under its own key.
- When on, the tree lists the components a template controller keeps but has deactivated, as muted rows with the badge word "cached", under that template controller. Aurelia 1 first (`if` with `cache` on), then Aurelia 2 (`if`/`else`, `switch` case, `promise` branches).
- Selecting a cached row opens the inspector read-only with a note naming what hides it; no Reveal in Elements, no highlight.
- `is:cached` joins the search qualifiers.
- The ids walk, tree-changed, Check for leaks and Memory are unchanged: a cached component still reads as removed there.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree`: ADDED "Cached components in the snapshot", "Cached components stay inspectable", "Cached controllers stay out of other walks".
- `component-tree-ui`: ADDED "Show hidden (cached) components setting", "Cached rows", "is:cached qualifier".
- `component-inspector`: ADDED "Inspector for a cached component".

## Impact

`src/hook/tree.ts` (`walk`, `walkV1`, `buildTree`, `buildV1Tree`), `src/hook/install.ts` (the snapshot call takes the flag), `src/shared/types.ts` (`ComponentNode.inactive`), `src/sidebar/preferences.ts`, `src/panel/tabs/components-tab.ts|html`, the Settings page's tree group, `src/sidebar/components/tree-view.ts` (muted row class), `inspector-view.ts|html`, `src/sidebar/styles/component-tree.css`, unit tests, e2e on both fixtures, guide Components and Settings, Antora `components.adoc`. No permission, dependency or pre-hook byte; not a recording path.
