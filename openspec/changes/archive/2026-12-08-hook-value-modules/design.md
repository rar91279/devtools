# Design

## Context

Measured at `af4f624` (round 19 being built; `round-18-leftovers` a-c committed). `src/hook/install.ts` is 3297 lines: lines 1-1089 are module setup, the `create*(deps)` wiring and the hook API object; lines 1090-3297 are the inspector readers, declared as functions inside `install()`. The value and expression blocks:

| Block | Lines at `af4f624` | Functions |
|---|---|---|
| Collections and map entries | 2434-2544 | `isMapLike`, `isSetLike`, `isMapEntryLike`, `formatPreview`, `collectionToDebugInfo`, `rangeRows`, `mapEntryToDebugInfo`, `convertMapEntryToDebugInfo` |
| Expressions | 2596-2678, 2693-2908 | `extractReferencedNames`, `isBindingLike`, `extractBindingExpression`, `unparseExpression`, `isAccessMemberAst`, `getFromScope`, `evaluateAstNode`, `getBindingDetails` |
| Debug values | 2909-3119, 3145-3165, 3274-3297 | `expandDebugValue`, `setValueOnDebugInfo`, `convertBindingToDebugInfo`, `convertObjectToDebugInfo`, `getNextDebugId`, `createErrorObject`, `getDebugPropertyKeys` |

Round 19 assumption: no round 19 change edits these blocks (`round-18-leftovers`, `inspector-di-no-create`, `aurelia1-profiler-rows`, `aurelia1-performance-track`, `aurelia1-tree-rows` and `aurelia1-plugin-panels` touch the DI functions, `builtIns`, `profiler.ts`, `updates.ts`, `timeline.ts`, `tree.ts`, `overlay.ts`, `v1.ts`). Line numbers shift; the function names above are the binding list. If round 19 did change one of them, the move carries the round 19 version.

Rules the moved code must keep: `tests/hook-memory.spec.ts` (no `.addEventListener(` outside `listen.ts`), the `prehook.spec.ts` source guard (no `_resolvers` in `src/hook` outside a file named `v1.ts`), page-facing code inside `try` (§21 M1), and `tests/hook-build.spec.ts` (the hook builds as one IIFE with no `import`).

## Decisions

**D1 Expression module.** `src/hook/expression.ts` exports the eight expression functions as plain functions. They read no closure state today except each other, so they move as they are; `unparseExpression` keeps its `expr: any): string` signature, which `createTimeline`, `createUpdateHighlighter` and `createMessaging` already receive through `unparse` deps.

**D2 Debug values module.** `createDebugValues(deps)` in `src/hook/debug-values.ts` returns `{ expand, setValue, fromObject, fromBinding, fromMapEntry, nextId, errorObject }` (the moved functions, renamed only at the boundary; inside the module the old names stay so the bodies are unchanged). `deps` carries exactly what the bodies read from the `install()` closure today: the `debugValueLookup` record passed to `install()`, `unparseExpression` (from D1), `getBindingDetails`, and whatever else the build shows is captured (the Developer lists it in the commit body). No new state: the registry object stays the one `install()` receives, so `getExpandedDebugValueForId` answers the same ids.

**D3 Boundary.** `install.ts` calls `createDebugValues` once, next to the other `create*` calls, and replaces each in-closure call with the module call. No hook method is added, removed or renamed.

**D4 Review aid.** The move is committed so that `git diff --color-moved=zebra` shows every moved function as moved: one commit per module, no edits inside moved bodies beyond the `deps.` prefix. A body that needs another change is a separate commit with its reason.

## Risks

- A closure variable missed in `deps` is a `ReferenceError` only on the path that reads it. Mitigation: TypeScript `noUnusedLocals` plus `bun run build`; the existing value tests (`hook-value-groups`, `hook-value-preview`, `hook-data-flow`, `hook-di`) run through `install()` and cover expand, groups, previews and bindings; the full e2e suite covers the inspector on both fixtures.

## Outcome

- `src/hook/expression.ts` exports only what other code calls: `unparseExpression`, `extractReferencedNames` (install.ts), `isBindingLike`, `getBindingDetails` (debug-values.ts). `extractBindingExpression`, `isAccessMemberAst`, `getFromScope` and `evaluateAstNode` stay module-private; `tests/hook-expression.spec.ts` reaches `evaluateAstNode` through `getBindingDetails(...).member`, so no export exists only for tests.
- D2 deviation, on purpose: `createDebugValues` returns the moved functions under their old names (`expandDebugValue`, `setValueOnDebugInfo`, `convertObjectToDebugInfo`, `getNextDebugId`, `formatPreview`) instead of `expand`, `setValue`, ... so no call site in install.ts changes and the move stays a pure move. `formatPreview` is returned too because the template and computed-property readers call it.
- `deps` is `{ debugValueLookup, denyListProps }`, destructured in the parameter list so the bodies need no `deps.` prefix. `nextDebugId`, `MAP_ENTRY_METADATA_KEY`, `ValueRange` and `GroupOf` move into the module (only the moved code used them; install.ts imports `ValueRange` for its `instanceof` check in `getExpandedDebugValueForId`'s preview).
- install.ts: 3288 lines at the start of the item, 2612 after (676 fewer). `dist/build/prehook.js` byte-identical (sha256 `ee722e82...9424`, 3753 bytes).
