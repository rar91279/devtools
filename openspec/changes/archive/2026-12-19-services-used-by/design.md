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

Built on `951a7176`; commits `134dc3d2` (D1), `8bf5c905` (D2), `9a9ed7c2` (D3), `37160a54` (e2e), plus the docs commit.

**Verify first 1**, settled by reading the fixtures' framework code (developers do not run Playwright):
- Aurelia 2 `createElementContainer` registers only `InstanceProvider`, `ViewFactoryProvider` and `RenderLocationProvider` rows, as expected.
- But the router's `RouteContext.setRoot` registers `Registration.instance(IRouteContext, …)` (a real `Resolver`, framework) in the app root component's own container, and Aurelia 1 registers `aurelia-dom-boundary` with `registerInstance` in every shadow DOM component's container (`shadow-card`) and `DOM.Element` in composed ones. D1 as written would have listed the routed v2 app root and the v1 `shadow-card`.
- So D1 also needs the row not to be an instance: `origin === 'framework' && isResolver(resolver) && lifetime !== 'instance'`. A resolved singleton still reads as `singleton` (cached factory on v2, instance of its key on v1), so a feature's own event aggregator counts before and after it is created. A feature that registers its aggregator with `Registration.instance` is not listed; that is the price of keeping the route context and boundary out.
- No fixture component registered only an event aggregator (`service-scope` also registers `ScopedCounter`). `static-badge` on both fixtures now registers only its own event aggregator and never resolves it, so the component tree and Messaging do not change; Services gains a `static-badge` container. Both fixtures were rebuilt (v2 dev and prod, v1). `services.spec.ts` expects it in the v2 container list. Container counts in Chrome are QA's to confirm.

**Verify first 2:** `resolverInstance` of a never-created singleton is its class on Aurelia 2 and `undefined` on Aurelia 1; only an object can match a field, so such a registration finds only "declared" consumers. The unit test checks the factory is never called.

**Bytes** (`build/hook.js`): start 247,301; D1 247,368 (+67). D2 first measured +913, over the 700 stop line. Cuts without behaviour change: one registration lookup shared by `getServiceSource`, `findRegistration` and the new call; one container-owner lookup shared with `resolveContainer`; the field test as `[].concat(value).includes(instance)`; the object test instead of the instantiated check. D2 is now +585; the hook is 247,953 (1,847 left).

**Deviations:**
- D2 walks the component's subtree for a component container (only its descendants can resolve from it) and the whole app for a root container; it lists custom attributes too, since the walk yields them and they inject like elements. Errors are `container-not-found` and `service-not-found`.
- D3 is its own collapsible section "Used by" (`data-section="usedBy"`) right after the Registration section, whose last part is Registered in. A failed read shows the section's state notice with Retry.
