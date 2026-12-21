## Context

On HEAD `2f81fe22`. Bytes (built): `build/hook.js` 254,731 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714. Measures: see the proposal table (planner run of `HOOK_MEASURE=1 … hook-size`, 2026-12-21).

Near-copies found by the planner's scan in `src/hook`:

- `component-info.ts` about lines 295-460: the Aurelia 2 and Aurelia 1 branches each build bindable rows and property rows with the same `setValueOnDebugInfo({ name }, vm[key], vm)` plus `interpolationMap[key].join(' | ')` block (four copies), and the same `instructions` row (two copies), and the same `!startsWith('$')` / `denyListProps` filter chains.
- `di-snapshot.ts` lines 66-90: the Aurelia 2 branch reads `controller.definition?.Type`, the Aurelia 1 branch `controller.behavior?.target`; the `inject` loop after it is the same.
- `profiler.ts` 276 and 418: the Aurelia 1 enter wrapper repeats `runSpan`'s try/catch but ends with `pop(span)` instead of `profiler.leave(span, result)`.
- `memory.ts` 28 and 50: `countTree` and `countV1Tree` share the counter scaffold; the walks differ.

## Verify first

1. Build and record `hook.js` bytes at HEAD (254,731). Add the method-name pin (D5) and see it pass at HEAD.
2. Run the unit specs of the four modules at HEAD and record the counts.
3. Performance: no fix is built unless a profile of a measured step shows one function at 20% or more of it. The planner saw none (install: compile about 5 ms, run about 18 ms, spread over module creation). Panel side: if a happy-dom unit bench of `TreeView` applying a 5,000-row tree (opt-in, like `TREE_BENCH=1`) takes over 100 ms, record it and plan a fix next round; do not fix it in this change.

## Decisions

**D1 One row builder.** In `createComponentInfo`, one local function builds a value row for a key of a view-model (debug info plus the interpolation expression); the four copies call it. One local function builds the `instructions` row. Each filter chain stays where it is (the Aurelia 1 one adds `denyListProps`).

**D2 One inject read.** `Type = version === 2 ? controller.definition?.Type : controller.behavior?.target`, then the one loop.

**D3 Span wrapper.** Only when `pop(span)` and `profiler.leave(span, result)` do the same for the Aurelia 1 enter path (read both; a unit case for an Aurelia 1 activate span with and without a throw must pass unchanged) does the Aurelia 1 wrapper call `runSpan`. Otherwise leave it and say why in the commit body.

**D4 Counter scaffold.** Merge only if the built `hook.js` gets smaller; otherwise leave it.

**D5 Method-name pin.** A unit case builds the hook (the way the hook specs already do) and compares the sorted `Object.keys` of the global hook with a list kept in the test. A merge that drops or renames a method fails it. The list is updated only by changes that mean to change the API.

**D6 No API or behaviour change.** No method, argument, result field or push message changes. Each merge is its own commit with its byte delta in the body.

## Not done

- Moving the sidebar's selection eval into the hook (item 1 "Not merged": adds bytes on every page).
- Lazy-creating hook modules on first use: the install profile shows no module worth the change, and it touches the install order that the pre-hook and the push stream rely on.
