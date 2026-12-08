## Why

On Aurelia 1 the Scope chain labels a repeat frame only `repeat item 2`, a `with` frame reads "Context object", and an Elements selection of a plain node inside a repeat item starts the chain at the owning component instead of at that item. The repeat's own expression and the item's values are what the user looks for.

Roadmap feature id: `v1-scope-chain-repeat` (roadmap "Next: round 25", item 4; closes backlog #125 and the two `shortcut:` comments at `scope-chain.ts:119` and `install.ts:305`). Dependencies: after `v1-app-start-profile` (both touch `install.ts`).

## What Changes

- v1 repeat frames read `repeat.for="user of users" · item 2 of 3`, v1 `with` frames `with.bind="address"`, as on Aurelia 2; without a comment anchor the label stays `repeat item n`.
- An Aurelia 1 `{ nodeId }` chain starts at the innermost repeat or `with` view holding the node.
- The v1 anchor lookup (`v1TemplateController`, `v1Declaration`) moves from `reactivity.ts` to `v1.ts`, shared by Scope chain and Reactivity.

## v1 behaviour

Aurelia 1 only; Aurelia 2 is unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `scope-chain`: MODIFIED "Scope frame rows" (the Aurelia 1 scenario's label); ADDED "Aurelia 1 template-controller frames", "Aurelia 1 node chain starts at the item".

## Impact

`src/hook/scope-chain.ts` (`describeV1`, deps), `src/hook/install.ts` (`nodeScopeChain`, scope-chain deps), `src/hook/v1.ts` and `src/hook/reactivity.ts` (moved helpers), unit tests; e2e on the Aurelia 1 fixture. No permission, dependency or pre-hook byte; no hook method added.
