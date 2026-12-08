## Why

`src/hook/install.ts` is 3297 lines at `af4f624` (the code review of rounds 13-14 measured 3284 and called it "too large to reason about"; round 19 adds more). It holds the hook's wiring and, in the same closure, every reader the inspector uses. The expression code (turning a binding AST into text, evaluating it against a scope) and the debug-value code (turning a value into inspector rows, the expandable value registry) are the two largest self-contained blocks, and both can only be tested through `install()`. This change moves them into their own modules, unchanged. It is the first of three install.ts cuts (round 20 items 1-3).

Roadmap feature id: `hook-value-modules` (roadmap "Next: round 20", item 1; architecture §26 R20-1; `backlog.md` "round-16 candidates" 2; `code-review-rounds-13-14.md` cleanup 1).
Dependencies: round 19 built and QA-verified, including `round-19-leftovers`. Before `hook-snapshot-modules` and `hook-install-wiring` (all three cut `install.ts`).

## What Changes

- New `src/hook/expression.ts`: `extractReferencedNames`, `isBindingLike`, `extractBindingExpression`, `unparseExpression`, `isAccessMemberAst`, `getFromScope`, `evaluateAstNode`, `getBindingDetails`, moved from `install.ts` with their bodies unchanged.
- New `src/hook/debug-values.ts`: `createDebugValues(deps)` holding the expandable value registry and `isMapLike`, `isSetLike`, `isMapEntryLike`, `formatPreview`, `collectionToDebugInfo`, `rangeRows`, `mapEntryToDebugInfo`, `convertMapEntryToDebugInfo`, `expandDebugValue`, `setValueOnDebugInfo`, `convertBindingToDebugInfo`, `convertObjectToDebugInfo`, `getNextDebugId`, `createErrorObject`, `getDebugPropertyKeys`, moved unchanged; what they read from the closure today comes in through `deps`.
- `install.ts` creates the debug values once and calls the moved functions; the hook API (`__AURELIA_DEVTOOLS_GLOBAL_HOOK__` methods and their answers) is unchanged.
- No behaviour change, no visible text change, no new hook method, no type change.

Aurelia 1: works as before (the moved code serves both versions, unchanged).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. A pure move: `.openspec.yaml` sets `skip_specs: true`; the behaviour is pinned by the existing specs and tests.

## Impact

`src/hook/install.ts` (about 650 lines fewer), new `src/hook/expression.ts` and `src/hook/debug-values.ts`; new `tests/hook-expression.spec.ts` (direct unit tests of the moved expression code). Existing tests unchanged. No user guide change.
