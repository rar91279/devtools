# Design

## Context

HEAD `10409a92` (names binding; `reactivity.ts` unchanged since `25bbcee5`). `hopsIn` (`reactivity.ts:374-404`) skips every binding with `!flow.reads(binding, frames)` (:381) before it asks `isTemplateController(child)` (:385); the Aurelia 1 loop (:390-401) has the same skip (:392). `controllerNode` (:423-440) visits `renderedViews` up to `VIEW_CAP = 200` (:326) per query and counts the rest in `more`. `downstream` (:450-455) is the only entry and runs only when Data flow is read. Contract: `getDataFlow` (`docs/team/architecture.md` section 4); no `types.ts` change (`DataFlowHop` already has `controller`, `depth`, `more`).

## Decisions

**D1 Second pass.** In the Aurelia 2 loop, a binding that fails `flow.reads` but targets a template controller goes into a local `unread` list instead of `continue`. After the loop, each entry becomes `controllerNode(child, binding, expression, mode, frames, flow)` and is pushed only when `node.children.size`. Read controllers are therefore visited first and keep their place under `VIEW_CAP`. Build note: `node.more` alone does not keep the node, or every unread 1 000-row `repeat` would show as "and 800 more" under every property. An unread controller adds no scope frame (`controllerNode`'s new `read` flag), so its own locals (`u` in `repeat.for="u of users"`) do not count as reads of the value; only owner reads and frames of read controllers above it count. A controller with both a read and an unread binding is entered once, as read.

**D2 Aurelia 1.** In the `v1Controllers` loop, the same for `isTemplateController(child)`: an unread binding goes to `unread`; the `bindingContext` owner check applies to children only, since an entered controller's views are checked binding by binding anyway.

**D3 No change for read controllers, for `else`** (reached through its `if`'s `renderedViews`), for Comes from, or while recording.

**D4 Fixture.** The first task looks for an unread `if` around an owner read in the fixtures; if none, `user-card` on both fixtures gets `<p if.bind="showEmail">${email}</p>`-style markup where the `if` reads a different property than the inner binding. Build note: none was found (the unread `if`s in `app` wrap only properties no top-level binding reads, which get no chain), and an `if` inside `user-card` would add a tree row under every card that many tree, keyboard and screenshot tests depend on. So both fixtures get `flow-card` (bindable `user`, `<p if.bind="open">${user.name}</p>`) behind `?flow`, bound as `user.bind="users[0]"`.

## Risks / Trade-offs

- [More views read per query] Capped at 200 per query as before; the measured `downstream` time on `?many=1000` goes in `tasks.md`.
- [An empty unread `repeat` with 1 000 rows] Visited only after read controllers; its views count against the cap, and with no inner hop it adds no node.

## Measurements

`HOOK_MEASURE=1` with `HOOK_FILE` (`e2e/tests/hook-size.spec.ts`), headless, median of 7; the starting build (`10f005bd` hook) and the built change interleaved old, new, old, new in the same hour. Data flow is `getDataFlow` on `app` and on `many-items` (its `count` chain now enters the unread 1 000-row `repeat`, the worst case) on `?many=1000`.

| | start run 1 | start run 2 | change run 1 | change run 2 |
| --- | --- | --- | --- | --- |
| v2 install / heap | 20.20 ms / 4.86 MB | 20.00 ms / 4.86 MB | 20.30 ms / 4.86 MB | 20.70 ms / 4.86 MB |
| v1 install / heap | 20.50 ms / 4.33 MB | 20.50 ms / 4.33 MB | 20.50 ms / 4.33 MB | 21.00 ms / 4.33 MB |
| v2 Data flow app | 0.30 ms | 0.30 ms | 0.70 ms | 0.60 ms |
| v2 Data flow many-items | 0.60 ms | 0.50 ms | 0.80 ms | 0.80 ms |
| v1 Data flow app | 4.70 ms | 5.10 ms | 5.00 ms | 5.20 ms |
| v1 Data flow many-items | 0.50 ms | 0.50 ms | 0.70 ms | 0.70 ms |

Install time and heap are unchanged (the change runs only while Data flow is read). Data flow grows by 0.2-0.4 ms, well inside the 50 ms bar of `reactivity.spec.ts`.
