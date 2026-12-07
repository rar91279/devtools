## Why

After `hook-value-modules`, `src/hook/install.ts` still holds the inspector's snapshot readers inside `install()`: the Dependency injection snapshot (both versions, the largest single block and the one rounds 18 and 19 changed three times), the Template snapshot with bindings, interpolations and template controllers, and the lifecycle hooks, computed properties and route info. Each round that touches one of them edits a 3000-line closure, and the `prehook.spec.ts` guard on private Aurelia 1 names (round 18 QA's one failure, `914b713`) trips on anything in that file. This change moves them into their own modules, unchanged, and writes down the guard as the spec rule it already is.

Roadmap feature id: `hook-snapshot-modules` (roadmap "Next: round 20", item 2; architecture §26 R20-2; `backlog.md` "round-16 candidates" 2).
Dependencies: `hook-value-modules` (same file; the snapshots call the debug values and expression modules).

## What Changes

- New `src/hook/di-snapshot.ts`: `createDISnapshots(deps)` with the DI readers of both versions (`extractKeyName` to `extractEnhancedDISnapshot`, including round 18's Aurelia 1 path and round 19's `existingInstance` use), unchanged.
- New `src/hook/template-snapshot.ts`: `createTemplateSnapshots(deps)` with the Template snapshot, bindings, interpolation map, template controllers and controller instructions, unchanged.
- New `src/hook/component-extras.ts`: lifecycle hooks, computed properties and route info, unchanged.
- The rule "only `src/hook/v1.ts` reads aurelia-dependency-injection's private `_resolvers`", enforced by `e2e/tests/prehook.spec.ts` since round 18, replaces the spec scenario that says no hook source names it (which `v1.ts` has contradicted since round 13).
- No behaviour change, no visible text change, no new hook method, no type change.

Aurelia 1: works as before (the Aurelia 1 DI path moves unchanged and still reads `_resolvers` only through `v1Resolvers` in `v1.ts`).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `di-introspection`: MODIFIED "Registration map is located without private member names" (the private-name scenario names its one exception, `src/hook/v1.ts`); ADDED "Aurelia 1 private DI names stay in the v1 module".

## Impact

`src/hook/install.ts` (about 780 lines fewer), new `src/hook/di-snapshot.ts`, `src/hook/template-snapshot.ts`, `src/hook/component-extras.ts`. Existing tests unchanged. No user guide change.
