## Context

Code read on HEAD `d22b03f7`.

- `src/hook/services.ts:194` `ownsRegistrations = (described) => described.some(({ row }) => row.origin === 'app')`, used for Aurelia 2 component containers (`collect`, line 232) and Aurelia 1 ones (`collectV1`, line 204).
- `originOf` (services.ts:144) marks every non-`Resolver` (`InstanceProvider`, `ViewFactoryProvider`, `RenderLocationProvider`) as `framework`. Aurelia 2 `createElementContainer` (runtime-html) registers only such providers on a component's own container: `INode`/`Element`/`HTMLElement`, `IController`, `IInstruction`, `IRenderLocation`, `IViewFactory`, `IAuSlotsInfo`. `isResolver` (`src/hook/di.ts:89`) is true only for Aurelia 2 `Resolver` (`_state`) and Aurelia 1 resolvers (`strategy` and `state`).
- `src/hook/di-snapshot.ts` `v2InjectKeys(Type)` reads the DI metadata cache or `Type.inject`; `heldFields(controller, ownerOf)` builds an instance index from the parent chain and matches own view-model fields (skipping bindables and `$controller`).
- `services-tab.ts` shows the registration detail with "Registered in" (round 64); Show in Components goes through `shell.selectComponent`.
- `build/hook.js` 247,301 of 249,800 bytes (2,499 left) at the start of round 68.

## Verify first

1. On both fixtures (also with `?twoApps`): list the containers `listContainers()` returns before and after the rule change, by a unit probe on a stub and a throwaway script against the built fixtures. Expect only containers with a real-resolver framework registration to be added and no per-component provider container. If no fixture component registers only an event aggregator, add one (`ea-feature` on v2 with `dependencies: [Registration.singleton(IEventAggregator, EventAggregator)]`, and an Aurelia 1 equivalent with its own child container) and rebuild both fixtures. Record the counts in Results.
2. Check that the registration's instance for "Used by" is read without creating it: a never-created singleton has no instance, so only "declared" consumers are found.

## Decisions

**D1 Container rule (hook, about 60 bytes).** `ownsRegistrations` becomes `described.some(({ row, resolver }) => row.origin === 'app' || (row.origin === 'framework' && isResolver(resolver)))`. `DescribedRegistration` already carries the resolver. The panel needs no change: such a container shows its rows when the Framework chip is on and the existing hidden-count line otherwise.

**D2 Consumers (hook, about 350 bytes).** `getRegistrationConsumers(containerId, name)`: find the container through the existing `listContainers` lookup, take its app record, find the registration by name (`findResolver`), take its key and its existing instance (`resolverInstance`, nothing resolved). Walk that app's custom elements once (`walkControllers` for v2, `walkV1Controllers` for v1); a component is a consumer when its class declares the key (`v2InjectKeys(Type)` or `Type.inject` on v1, compared by identity) or an own view-model field (skipping bindables and `$controller`) is the instance or an array of it. Each answer `{ componentId, name, how: 'declared' | 'field', field? }`; a component that both declares and holds it is listed once as "field". Errors answer `{ error }`. Reuse `heldFields`' skip list by extracting it; no second index.

**D3 Panel.** A collapsible "Used by" section after "Registered in", read once per selected registration (not on refresh ticks); each row is a `link-btn` "Select <name> in Components" plus muted "declared" or "field <name>"; empty: "No component uses it."; error: the existing section error line. No new button style.

**D4 Byte budget.** D1 60, D2 350 (stop line 700). The Developer measures `build/hook.js` after each; above the stop line, look for a cut without behaviour change first, else stop D2, record its measured cost in the backlog and say so.

New `types.ts`: `export interface RegistrationConsumer { componentId: string; name: string; how: 'declared' | 'field'; field?: string }`. Contracts (architecture.md section 4): one new pull method on the hook; no push.

## Results

(filled in by the Developer)
