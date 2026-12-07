# Design

## Context

Measured at `af4f624`; names are binding, line numbers shift with round 19.

| Block | Lines at `af4f624` | Functions | Round 19 |
|---|---|---|---|
| Lifecycle, computed | 1324-1391 | `extractLifecycleHooks`, `extractComputedProperties` | none |
| Dependency injection | 1392-1780 | `extractKeyName`, `inferDependencyType`, `extractDependencies`, `getRegistrationCount`, `getContainerOwnerName`, `containerOwners`, `extractContainerHierarchy`, `findProvidingContainerDepth`, `findProvidingContainer`, `getValueType`, `getInstancePreview`, `describeResolved`, `v1ContainerInfo`, `v1Dependency`, `v1ContainerHierarchy`, `extractV1DISnapshot`, `extractEnhancedDependencies`, `extractAvailableServices`, `extractEnhancedDISnapshot` | `inspector-di-no-create` replaces `container.get` with `existingInstance` (`di.ts`) in `extractEnhancedDependencies`; `round-18-leftovers` D4 adds `registrationName` to `v1Dependency` |
| Route | 1781-1833 | `extractRouteInfo` | none |
| Template | 1834-2034, 2545-2595, 2679-2692 | `extractTemplateSnapshot`, `extractTemplateBindings`, `extractTemplateControllers`, `getControllerBindings`, `extractInterpolationMap`, `getControllerInstructions` | none |

Written rule today: `openspec/specs/di-introspection` "Registration map is located without private member names", scenario "No private names in hook sources": `src/hook` has no `_resolvers`. The code has had `src/hook/v1.ts` `v1Resolvers` read Aurelia 1's public-but-underscored `_resolvers` since round 13, and `e2e/tests/prehook.spec.ts` ("sources use no au-started selectors and no private DI names") checks all of `src/hook` except files named `v1.ts`. A comment in `install.ts` naming it failed round 18 QA (`914b713`). The moved DI code must keep it out, in code and comments.

## Decisions

**D1 DI module.** `createDISnapshots(deps)` in `src/hook/di-snapshot.ts` returns `{ dependencies, enhanced }` (today's `extractDependencies` and `extractEnhancedDISnapshot`; the rest stay module-private). `deps`: `getInstanceId`, `getComponentHost` (from the overlay), `componentName`, the debug-values `fromObject` if the preview uses it, and whatever else the closure supplies today (listed in the commit body). It imports `di.ts`, `v1.ts` and `services.ts` helpers directly, as `install.ts` does now. It never names `_resolvers`, in code or comments.

**D2 Template module.** `createTemplateSnapshots(deps)` in `src/hook/template-snapshot.ts` returns `{ template, bindings, controllers, interpolations }`; it imports `unparseExpression`, `extractBindingExpression`, `getBindingDetails` from `expression.ts` (round 20 item 1).

**D3 Extras module.** `src/hook/component-extras.ts` exports `extractLifecycleHooks`, `extractComputedProperties`, `extractRouteInfo` as plain functions (they read only the controller and imported helpers; any captured name becomes a parameter).

**D4 Rule written down.** The `di-introspection` private-name scenario names its one exception and a new requirement states the rule the test already enforces: only `src/hook/v1.ts` may read `_resolvers`, and no other hook source names it. No new test: `prehook.spec.ts` is the check; the spec scenario now matches it.

**D5 Review aid.** One commit per module, bodies unchanged except `deps.`; `git diff --color-moved` shows them as moved.

## Risks

- Same as `hook-value-modules`: a missed closure variable. The DI path is covered by `tests/hook-di.spec.ts` (both versions, the round 19 no-create spies), `services` and router unit tests, and the DI and Show in Services e2e on both fixtures.

## Outcome

- Every factory keeps the moved bodies byte-identical and at their old indentation; deps are destructured in the parameter list, so no body needed a `deps.` prefix, and each returns the moved functions under their old names, so no call site in `install.ts` changed (as in `hook-value-modules`).
- D1: `createDISnapshots` returns `extractDependencies` and `extractEnhancedDISnapshot` (not `dependencies`, `enhanced`). Deps: `detectControllerVersion`, `getInstanceId`, `overlay` (typed as `getComponentHost` only), `services` (`availableServices` only), `errorMessage`. No file under `src/hook` but `v1.ts` names `_resolvers`.
- D2: `createTemplateSnapshots` returns `extractTemplateSnapshot`, `getControllerBindings`, `extractInterpolationMap`, `getControllerInstructions` (the last three are also used by `extractControllerInfoCore`, which stays in `install.ts`); `extractTemplateBindings` and `extractTemplateControllers` stay module-private. Deps: `detectControllerVersion`, `formatPreview`.
- D3 deviation, on purpose: `component-extras.ts` exports `createComponentExtras(deps)` instead of three plain functions. Turning the captured names into parameters would have changed the bodies and the call sites; the factory keeps both unchanged. Deps: `detectControllerVersion`, `formatPreview`, `getInstanceId`, `pre`, `routerDeps`.
- `install.ts`: 2612 lines at the start of the item, 1843 after (769 fewer). `dist/build/prehook.js` byte-identical (sha256 `ee722e82...9424`, 3753 bytes). `bun test` 2677 pass, as the baseline.
