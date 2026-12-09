## Why

In a large tree the user returns to the same few components every session and cannot filter the tree by state ("only the ones with errors", "everything but `au-compose`"). The tree already knows the states as badges; the search only matches names and some badge words.

Roadmap feature id: `tree-stars-and-qualifiers` (roadmap "Next: round 28", item 5; backlog #110). Dependencies: none.

## What Changes

- A **Star** toggle in the inspector header (panel and Elements pane); stars per inspected origin and component name in the extension's local storage, at most 200; starred rows carry a ★ badge.
- The Components search reads `is:starred`, `is:activating`, `has:errors`, `is:updated` and `-word`; parts combine with AND; an unknown qualifier says so under the field.
- Aurelia 1 and 2.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED "Starred components" and "Components search qualifiers".

## Impact

`src/sidebar/components/tree-view.ts` (the `search` bindable `{ text, test }`, D2), `src/panel/tabs/components-tab.ts|html` (parser, badges, message), `src/sidebar/preferences.ts`, `src/sidebar/components/inspector-view.html|ts` (Star button), unit and e2e specs, guide Components search, Antora `components.adoc`. No permission (extension `localStorage`), dependency or pre-hook byte.
