## Why

Inside a repeat, the Reactivity section's "Comes from" stops at the item expression and names a repeat local as the owner's property: for `<user-card repeat.for="user of users" name.bind="user.name">` it shows "app · user.name" and ends, and `foo.bind="user"` shows "app · user", although `user` is not a property of app. On Aurelia 1 the same hop reads "? · user.name", because the owner is looked up on the item's own context (`src/hook/reactivity.ts:161`); visible today on the v1 fixture. The user guide names this as a limit (`docs/team/explore-round-21.md` §3).

Roadmap feature id: `data-flow-scopes` (roadmap "Next: round 21", item 2; backlog round-13 candidate 4, R12-5; architecture R21-2). Slice A only (Comes from); Goes to into template-controller views is roadmap "Draft: round 22" item 1.

Dependencies: round 21 `scope-chain` (`scopeOf`, `whereIs` in `src/hook/scope-chain.ts`).

## What Changes

- Comes from adds a hop for the repeat or `with` that supplies a name (`app · users  repeat.for="user of users"  item 2 of 4`) and continues from that binding's source, on Aurelia 2 and 1; nested repeats follow.
- `DataFlowHop` gains `note?: string`.
- Aurelia 1 hops inside a repeat name the real owner instead of "?".
- v2 fixture gains a small `role-chip` element inside a Map repeat nested in a teams repeat, and one `with.bind`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `reactivity-inspection`: MODIFIED "Upstream and downstream hops"; ADDED "Template-controller hops", "Item notes on template-controller hops".
- `reactivity-section`: MODIFIED "Comes from group".

## Impact

`src/hook/reactivity.ts`, `src/shared/types.ts`, `src/sidebar/components/inspector-view.ts|html`; `tests/hook-data-flow.spec.ts` (the case at line 107 becomes two hops), `tests/inspector-view.spec.ts`; v2 fixture (`role-chip`, `teams`, `roleCounts`, `selectedTeam`; no new user-card); `e2e/tests/reactivity.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts`; `docs/user-guide.md`. No new permission, dependency or pre-hook bytes.
