# Design

## Context

`rankedItems` (`src/panel/tabs/profiler-tab.ts:288`) keeps items whose lower-case name `includes` the trimmed filter text; `showInstances` unchecks Group by component and sets `filterText` to the grouped row's name. `findInState` (`src/sidebar/store-format.ts`) prunes the rows: a row with matching descendants is kept with `expandedValue.properties` replaced by the pruned children; a row that matches by key without matching descendants is kept whole and collapsed.

## Decisions

**D1 Exact instances.** `showInstances` stores the name in `instancesOf`. While `filterText.trim()` equals it (case-insensitive), `rankedItems` keeps only items whose name equals it; once the text differs (typing, Escape, Clear) `instancesOf` is cleared and substring matching applies again. No new control or text.

**D2 Key match keeps children.** In `prune`, when a row matches by key and has matching descendants, its children are all its original children in order: each child holding a match is its pruned copy (expanded), every other child is kept as is with `isExpanded: false`. Counts, the 200 cap and marks are unchanged; a row that matches only by value, or not at all, is pruned as today.

## Copy

No new text.

## Risks

A user who types the exact name of a component by hand still gets substring matching; only Show instances is exact. Large key matches show more rows than before, bounded by the state already in the panel.
