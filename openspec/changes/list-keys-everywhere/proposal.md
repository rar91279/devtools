## Why

Feature R99/6 (group 2, audit 3, M). Depends on no other change of this round.

The shortcut table promises Enter and Esc for any list with details. Components, the most used tab, does not do it. In Timeline and Services Enter lands on a button, and a second Enter can leave the tab. In Computed the arrows stop at every getter.

## What Changes

- Components: Enter on a row goes to the details, Esc comes back to the row.
- In every tab Enter focuses the details pane itself, not a button.
- Computed: ↑ and ↓ go on to the next value of the section.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `devtools-panel`: List and detail keyboard
- `component-inspector`: Arrows run through Computed
- `component-tree-ui`: Tree keyboard navigation

## Impact

- `src/sidebar/list-keys.ts`, `components-tab.ts|html`, `timeline-tab.ts|html`, `services-tab.ts|html`, `inspector-view.html`, `property-list.ts`
- Bytes: 0 in the hook files.
