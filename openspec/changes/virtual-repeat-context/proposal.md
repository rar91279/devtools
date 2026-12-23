## Why

Rows inside `virtual-repeat` read "Context object" in the Scope chain and get no Repeat context, and Reactivity does not follow a value through them. `$previous`, the opt-in repeat value of Aurelia 2.0.0-beta.27, is unknown (docs/team/market-research-2026-12-23.md, P3). Round 92 item 4.

## What Changes

- Scope chain, Repeat context and Reactivity treat `virtual-repeat` as a repeat, on Aurelia 2 and Aurelia 1. The item number is the item's index in the list, not the position of the recycled row.
- `$previous` shows in Repeat context and Scope chain when the repeat turned it on, and ends a Reactivity chain like `$index`.

## Capabilities

### Modified Capabilities
- `scope-chain`: repeat rows with `$previous`, virtual-repeat frames.
- `reactivity-inspection`: hops through virtual-repeat.

## Impact

`src/hook/scope-chain.ts`, `src/hook/reactivity.ts`, `src/hook/v1.ts` and their unit specs. Hook bytes: estimate 350, bar for this change 500. No contract change. `@aurelia/ui-virtualization` is not added to any `package.json`; the unit stubs copy its shape.
