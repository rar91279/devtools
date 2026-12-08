# Design

## Context

HEAD `f4d8913` (names binding, lines not).

- `inspector-view.ts` `filtered` (:845-862) builds each section with `section(rows, query)` and `matching(rows, query)`, which keep rows whose `name` contains the lower-cased query; attributes filter their `bindables`. `propertyFilter` (:392) is cleared on a new selection (:424).
- Property rows (`DebugProperty`) carry `name`, `value` (a string preview for objects, the primitive otherwise), `type`, and `expandedValue.properties` once expanded.
- `property-list.html` renders name and value; the Components search already marks matches with a shared highlight class.

## Decisions

**D1 Match.** A row matches when `name` or `valueText(row)` contains the query, case-insensitively; `valueText` is the same one-line text the row shows (`formatValue` of the row, already used by the list), computed once per row per query. An expanded row matches also when one of its loaded children (recursively, through `expandedValue.properties` only) matches; a parent kept only for a matching child shows only its matching children while the filter is on; a parent that matches by its own name or value shows all its loaded children. Rows never expanded match only by their own one-line text; nothing is fetched (ASK USER default).

**D2 Marking.** `property-list` gets the query (a bindable `highlight`), and marks the first match in the name and in the value with the existing highlight class; no marking when the query is empty.

**D3 Words.** The field keeps "Filter properties" as placeholder and `aria-label` (values belong to properties; ASK USER default); the no-match text stays `No properties match "<text>".`.

## ASK USER (recorded default)

- The filter matches names and shown one-line values and never fetches unexpanded values; the field keeps its name "Filter properties". Default: yes.

## Measurement

Panel-only. Unit: a keystroke on a component with 2 000 rows (500 of them with loaded children) recomputes `filtered` in under 16 ms on the build machine (median of 7, `performance.now`); recorded in `tasks.md`.

## Risks

- Previews of long strings are cut; a match beyond the cut is not found. The guide says the filter searches the shown values.
