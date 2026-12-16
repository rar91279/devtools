## Why

Three rows from the round 51 UI and UX reports (`qa-ui-51.md`, `ux-51.md`) that the backlog kept for a decision. The Project Owner decides them here (roadmap "Next: round 52", order 4). Feature ids: `ui-states`, `component-inspector`, `component-tree-ui`; no dependency.

- QA 14 rest: no-match states differ. Store "Filter actions" leaves only the `@init` row and says nothing (`store-tab.ts:353`); Resources says "No resources match." without the query or a Clear button (`resources-tab.ts:168`); Messaging messages and Services name the query but offer no Clear. Components, the inspector and Messaging channels already say `No <things> match "<query>".` with "Clear filter".
- QA 12: "select this component" links have two styles: "Declared in app" is a plain magenta link (`inspector-view.html:23`), "Waiting for ⊕name" and Resources "Used in ⊕app" are icon text buttons (`inspector-view.html:65`, `resources-tab.html:58`). Decision: a component name inside a sentence or list is a plain link (the name is the target, as in "Declared in"); icon text buttons stay for actions ("Show it", "Turn on", "Clear filter").
- UX 9: Components says "47 components" counting custom attributes and template controllers; Memory says "Components on the page 19". Decision: the Components count counts custom elements only and names the rest: "19 components · 28 attributes" (attributes and template controllers together, left out when 0); the search line "N of M components match" and the announcement use the element count.

## What Changes

- Store (action filter), Resources, Messaging messages and Services show `No <things> match "<query>".` with a "Clear filter" text button (focus goes back to the filter) when a non-empty filter hides every row; the Store keeps showing `@init` above the line.
- "Waiting for <name>" and Resources "Used in" use the `link-btn` style without the select icon; accessible names and titles stay.
- Components count text and announcement count custom elements only, attributes and template controllers in a second part.

## Capabilities

### Modified Capabilities
- `ui-states`: one no-match pattern on four more lists.
- `component-inspector`: one style for component name links.
- `component-tree-ui`: component count wording.

## Impact

`src/panel/tabs/store-tab.*`, `resources-tab.*`, `messaging-tab.*`, `services-tab.*`, `components-tab.ts`, `src/sidebar/components/inspector-view.html`; unit and e2e text expectations; the guide where it quotes the count. No `types.ts` change. v1: same as v2 (the tree node kind is already filled on both).
