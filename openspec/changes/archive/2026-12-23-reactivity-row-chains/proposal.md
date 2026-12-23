## Why

An open Reactivity row stops after one step: "get subtotal" is listed, but what it leads to is in another row. "What changes if I edit this" and "why does this not update" need several rows and the guide. The section is also the last one under Internals. The user on 2026-12-23: "do intended rows, try to be as infomative as possible" ("intended" means indented). Round 92 item 2.

## What Changes

- "Reacts here": below each getter, indented, everything it leads to down to the end of the chain: getters that read it, page parts, template controllers, child component properties, callbacks.
- "Comes from": below each property a getter reads, indented, where that comes from, down to the source, with the not observed and dirty-checked reasons in words on the way.
- "Goes to" uses the same nested list.
- The closed row's summary counts what is reached only through getters.
- Reactivity moves out of Internals to its own section directly under Updates, collapsed by default, in the panel, the Elements pane and the Sources pane.
- Aurelia 1 shows what `@computedFrom` and its bindings give.

## Capabilities

### Modified Capabilities
- `reactivity-section`: groups, getter rows, summary, new nested steps.
- `component-inspector`: section order, Scope chain position.

## Impact

`src/sidebar/components/inspector-view.ts|html`, a new recursive shared component `flow-steps`, a pure module for the step tree, `src/sidebar/styles/reactivity.css`, the three `main.ts` files, `tests/helpers.ts`; unit and e2e specs that open Reactivity through Internals; user guide, Antora components and Troubleshooting pages, the reactivity screenshots (QA). 0 hook bytes: everything is in `DataFlowSnapshot`. Depends on nothing; `virtual-repeat-context` before it adds hops, not fields.
