## Context

Read on HEAD `388bff47`. Bytes: `build/hook.js` 254,360 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714.

At HEAD (`src/hook/agent-tools.ts`): `ownersOf(nodes, id)` (`:44`) walks the tree snapshot; `read` uses it for `definition` (`:150-154`). `componentState` (`:117`) returns id, host, bindables, properties. `profile` stop (`:166-182`) maps activities to `{ trigger, ms, spans, slowest }` and interactions to `{ type, target, componentName, ms }`. Types: `Activity.cause?: UpdateCause { rowId, label, parent? }`, `WaterfallSpan.componentId`, `name`, `ownUpdates`, `bindings?: BindingStat[] { expression, target?, count, time }`.

## Verify first

1. Does a component span's time in the Waterfall mean its own time or include children (nested spans by `parent`)? Use own time: span length minus child spans, or `ownUpdates` for update spans; check which the Profiler tab shows as a component's time and use the same.
2. Is `cause.label` a plain sentence an agent can read ("click on button.increment" or similar)? Check `profiler.ts` where `cause` is set.
3. Cost of `deps.tree()` per `aurelia_component_state` call on the many-items fixture (2,000 nodes cap): it already runs for `definition`; confirm no other tool depends on state being cheap (set_property calls `componentState`: make `owners` a separate step so `setProperty` does not walk the tree).

## Decisions

**D1** `aurelia_component_state` answers `owners` from `ownersOf(tree.apps, id)` after the rows; `setProperty` uses the rows only (no tree walk).

**D2** `stop`: per activity `cause: cause?.label` when present, `components`: span groups by `componentId`, own time summed, top 5 with `ms` rounded to 0.1; `bindings`: all `bindings` of its update spans merged by expression and target, top 3 by time. Interactions add `componentId`. Same `mask` call.

**D3** Descriptions: `aurelia_component_state` "… bindables, properties and owners (root first) …"; `aurelia_profiler` "… Stop gives each activity with its cause, slowest components and bindings, and slow interactions …"; each at most 200 characters (existing unit check).

**D4** Source location: not built (see proposal). If chrome-devtools-mcp later lets a third-party tool call DevTools' `inspect` or read a function location, revisit.

## Noise pass

No extension UI changes.

## Not done

- Source location (page script cannot read it).
- A per-render diff of values (React's "why did this render" lives in the panel's Update causes, which `aurelia_timeline_rows` already returns as `cause`).
