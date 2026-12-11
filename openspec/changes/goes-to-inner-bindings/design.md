# Design

## Context

HEAD `10409a92` (names binding; `reactivity.ts` unchanged since `25bbcee5`). `hopsIn` (`reactivity.ts:374-404`) skips every binding with `!flow.reads(binding, frames)` (:381) before it asks `isTemplateController(child)` (:385); the Aurelia 1 loop (:390-401) has the same skip (:392). `controllerNode` (:423-440) visits `renderedViews` up to `VIEW_CAP = 200` (:326) per query and counts the rest in `more`. `downstream` (:450-455) is the only entry and runs only when Data flow is read. Contract: `getDataFlow` (`docs/team/architecture.md` section 4); no `types.ts` change (`DataFlowHop` already has `controller`, `depth`, `more`).

## Decisions

**D1 Second pass.** In the Aurelia 2 loop, a binding that fails `flow.reads` but targets a template controller goes into a local `unread` list instead of `continue`. After the loop, each entry becomes `controllerNode(child, binding, expression, mode, frames, flow)` and is pushed only when `node.children.size || node.more`. Read controllers are therefore visited first and keep their place under `VIEW_CAP`.

**D2 Aurelia 1.** In the `v1Controllers` loop, the same for `isTemplateController(child)`: an unread binding goes to `unread`; the `bindingContext` owner check applies to children only, since an entered controller's views are checked binding by binding anyway.

**D3 No change for read controllers, for `else`** (reached through its `if`'s `renderedViews`), for Comes from, or while recording.

**D4 Fixture.** The first task looks for an unread `if` around an owner read in the fixtures; if none, `user-card` on both fixtures gets `<p if.bind="showEmail">${email}</p>`-style markup where the `if` reads a different property than the inner binding.

## Risks / Trade-offs

- [More views read per query] Capped at 200 per query as before; the measured `downstream` time on `?many=1000` goes in `tasks.md`.
- [An empty unread `repeat` with 1 000 rows] Visited only after read controllers; its views count against the cap, and with no inner hop it adds no node.
