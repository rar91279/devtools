## Context

Contracts: architecture section 4; no hook change. The existing no-match pattern lives in Components and the inspector (`No properties match "q".` + `text-btn` "Clear filter"). Tree nodes carry `kind` (`custom-element`, `custom-attribute`, `template-controller`; `src/shared/types.ts`). No new `types.ts` additions.

## Decisions

**D1 No-match line.** Each list gets a getter `noMatchText` (`No actions match "q".`, `No resources match "q".`, `No messages match "q".`, `No services match "q".`) and a `clearFilter()` that empties the filter and focuses its input, rendered with the existing empty-state markup. The Store line sits under the `@init` row (`@init` is the base of every diff and stays). Services keeps "No services match the filters." when only chips hide rows (no query to clear). The Messaging "Only Aurelia's own messages so far" text is unchanged.

**D2 Name links.** `text-btn` + `data-icon="select"` becomes `link-btn` on the two name buttons; CSS unchanged (`link-btn` exists). The round 50 rule "in-text buttons on the text line" holds for `link-btn` already.

**D3 Count.** `componentTreeCount` counts nodes with kind `custom-element` (a `synthetic` root is not counted, as today); a new getter counts the rest. Text: "1 component", "19 components", "19 components · 28 attributes". The announcement and "N of M components match" use the element count. Computed in the existing tree pass (no extra walk per render: the counts are set where `parents` is filled).

## Risks

- The Memory count and the new Components count can still differ (Memory counts live controllers, the tree hides cached ones by a setting); the wording no longer suggests they count the same thing only when they do.

## Results

- D1: as planned. Messaging messages gets its own `clearMessageFilter()` (the channels `clearFilter()` keeps its behaviour). Services shows Clear filter only when a text query hides every row.
- D2: `link-btn` had no shared rule (only `button.container-owner` and `.stack-trace .link-btn`), so `base.css` now has one: accent colour, underline on hover.
- D3: counted in the `indexParents` pass. The search count title uses both parts ("3 of 19 components · 28 attributes match"), because the search also matches `if` and `repeat` rows and "3 of 2 components" would be wrong.
