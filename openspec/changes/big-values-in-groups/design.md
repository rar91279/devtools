# Design

## Context

`expandDebugValue` (`src/hook/install.ts`) turns an array into an object keyed by index and returns one row per item; Map and Set get a `size` row and one `[i]` row per entry. Every row is registered in `debugValueLookup` with a `debugId`, and the panel expands a row with `getExpandedDebugValueForId(debugId)`. `flattenProperties` (`src/sidebar/format.ts`) builds each row's edit path from the row names, as numbers under a parent of type `array`. The Store's `toProperties` (`src/sidebar/store-format.ts`) builds the whole tree in the panel and cuts arrays at 100 (`MAX_ITEMS`) with a "… <n> more" row. Contracts: architecture §4 `Property`, §23.1 `Property.groupOf`.

## Decisions

**D1 Group sizes and names.** Up to 100 entries: rows as today. 101 to 10 000: groups of 100. Above 10 000: groups of 10 000, each opening into groups of 100. Names `[<first> … <last>]` with U+2026 and a space on each side; the last group ends at the last index (`[200 … 249]`). A Map or Set keeps its `size` row before the groups; its entry rows keep the names `[i]`.

**D2 Group values in the hook.** A group row is `{ name, type: 'group', groupOf: 'array' | 'map' | 'set', canExpand: true, canEdit: false, value: '' }` registered with an internal range `{ source, start, end }` as its expandable value. `expandDebugValue` of a range returns only the rows (or sub-groups) of that range; for Map and Set it walks the iterator once and skips to `start`. No new hook method.

**D3 Paths.** `flattenProperties` passes the parent path through a group row unchanged and, under a group with `groupOf: 'array'`, makes the child segment a number. So item 150 inside `[100 … 199]` keeps the path `['items', 150]` and editing, Add and Delete work as today. Add item stays on the array's own row.

**D4 Group rows in the list.** `property-list` renders a group row with its name and disclosure only: no value, no edit control, no More actions menu, no Log to console, no copy. Its title is "Items <first> to <last>".

**D5 Store.** `toProperties` uses D1 for arrays (the Store state is JSON, so no Maps or Sets) instead of the `MAX_ITEMS` cut and the "… <n> more" row. Children are still built in the panel from the state it holds; group keys for keeping branches open are `<path>.[<first>…<last>]`.

## Copy

- Group names `[0 … 99]`, `[100 … 199]`, `[0 … 9999]`; title "Items 0 to 99"

## Risks

A group open while the array shrinks may describe items that no longer exist; the existing re-read after a change (pushed value or poll) rebuilds the groups, as it does for rows today.
