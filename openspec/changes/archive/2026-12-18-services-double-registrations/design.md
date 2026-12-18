## Context

Services tab: `src/panel/tabs/services-tab.ts|html|css`. Hook: `src/hook/services.ts` (`listContainers` returns each container with `ownNames.app` and `ownNames.framework`; `listRegistrations(containerId)` returns the rows with lifetime and `instantiated`). Inspector Dependency injection: `src/sidebar/components/inspector-view.html` and `answerDependency` in `src/hook/di-snapshot.ts` (nearest own registration on the chain answers, farther ones are `shadowed`, text "also registered in … (not used)").

Aurelia 2 facts that matter (kernel in the fixture): a component's `static dependencies` are registered in its container after the constructor ran; `container.get` of an unregistered class walks to the root and registers it there on the fly (`_jitRegister`, unless the class is `@singleton({ scoped: true })`, which registers in the requester). So `static inject = [X]` plus `dependencies = [X]` gives two registrations: the root one is used and created, the own one waits and creates a second instance for the next resolve under that component. This is a common way to get a "double-initialised singleton".

## Review by the Project Owner, the UX expert and the DevEx expert

Probe on HEAD `71b5dfd0` (2026-12-18), throwaway Playwright spec through `openBridgedPanel` (real panel, real hook, deleted afterwards): v2 production fixture `/` and `/?twoApps` (4192), v1 fixture `:4175/?twoApps`. Screenshots in light and dark, 1280 px and 640 px, in `C:\Users\R3128~1.MER\AppData\Local\Temp\claude\0edd4bd9fdcc6608\49fd25d5-1a1b-4a92-9a5a-a27b54507362\scratchpad\services-review\` (log: `probe-log.txt`).

| Job | Today (clicks, time) | Shots |
|---|---|---|
| Is this service a singleton or created twice? | Know the (minified) name `uo`, type it (424 ms to the filtered list), read the tree counts (Root 1, service-scope 1, di-modes 0), click service-scope, click the row: 2 clicks plus typing. Root says created, service-scope says not created yet. Without the name: click every container and compare by eye. No signal. | `v2-02-filter-scoped-*`, `v2-03-root-scoped-detail-*`, `v2-04-scope-scoped-detail-*` |
| Which container registered it and which scope wins? | Services shows where it is registered, not which one a component got. The inspector shows it per component, inside Internals (2 more clicks), and on v2 `service-scope` it is wrong: "uo from service-scope · singleton, also registered in Root (not used)". | `v2-08-inspector-di-service-scope-*` |
| Who uses this service? | Not answered in Services. Select each component, open Internals and Dependency injection. `di-first-class` adds "Used by". | `v2-08-inspector-di-*` |
| Why does my component get another instance than its sibling? | Inspector on both components, compare "from …"; misleading in the case above. | same |
| Find a service by name | Works when the name is readable. On v1, Filter "ScopedCounter" with Root selected: empty list, "No services match"; the two hits are only the "1 service" counts on service-scope and di-modes. In `?twoApps` v2, "Service" finds nothing because `SecondService` is minified. | `v1-02-filter-scoped-*`, `v2two-02-filter-service-*` |
| What did this plugin register? | Not answerable: Framework shows 68 root rows alphabetically (v2), several minified (`bh`, `Bl`, `Bv`, `co`, `H_`), with no source. | `v2-07-root-framework-on-*` |

Cross-container numbers (hook, in the page): 222 registrations in 3 containers in 0.9 ms (v2), 342 in 4 in 1.4 ms (v2 twoApps), 120 in 5 in 0.5 ms (v1). Names registered in more than one container of the same app: all origins 12 (v2; mostly per-component framework providers such as `INode`, `IController`, plus the deliberate `IEventAggregator` of `service-scope`), app origin only 1 (`uo` = ScopedCounter: Root created, service-scope not created yet). v1 app origin: 1 (`ScopedCounter` in `service-scope` and `di-modes`, both created, two `NewInstance.of` instances on purpose). Across the two app roots, about 40 framework names repeat; per-app grouping removes them all.

Ranked problems (PO ranking; UX and DevEx notes where they disagree):

1. The inspector names the wrong container when the nearest registration was never created (v2 `service-scope`). Correctness, and it hides the exact bug the tab is valued for. Fix in the hook (D4).
2. No signal for a name registered in more than one container. The job needs the name, typing and container clicks; with minified names it needs the minified name. Fix: marker, notice and "Registered in" (D1 to D3), panel only.
3. The text filter searches the selected container only. The list says "No services match" while other containers match. Fix: name them in the empty message (D5).
4. "Who uses this service?" has no answer in the tab. Covered by `di-first-class` D4 ("Used by"); not repeated here.
5. Created column: "yes" or blank; blank means "not created yet" for a singleton and "does not apply" for the rest. The accessible name is right. Low; not picked (the Created wording requirement was settled in an earlier round).
6. The detail keeps a row the filter now hides (v2 shot `v2-06-filter-ea-framework-on-1280-light.png`: list shows IEventAggregator, detail still shows `uo`). Low; not picked.
7. A container whose only own registrations are framework-origin (for example a feature that registers just its own `IEventAggregator`) is not listed in the tree (`ownsRegistrations` needs an app row). Found by reading `services.ts`, not probed: the fixture's `service-scope` also registers ScopedCounter. Not picked; a probe first.
8. "What did this plugin register?" needs `register()` attribution at start-up, which only the 4096-byte pre-hook could do. Won't do.

UX: wants the duplicate signal visible without a click, so a notice above the list, not only a filter chip. DevEx: a third chip would be one more persisted filter state and one more tree-count rule; the notice plus the row marker is enough and tests simply. Agreed: notice and marker, no chip.

UX: wants a warning colour on the marker. PO: two containers can be on purpose (`NewInstance.of`, a feature's own event aggregator), so the marker says a fact ("in 2 containers"), the detail sentence explains; `--warn` text, no icon, no red. DevEx agrees; app origin only keeps it quiet (1 marker per fixture).

DevEx: D1 to D3 and D5 need no hook bytes: `ownNames.app` is already in `listContainers`, and the detail reads the other containers with the existing `listRegistrations`, one call per container that has the name (2 on both fixtures), only when such a row is selected.

## Comparison (from knowledge, not re-checked online)

- Angular DevTools, Injector Tree tab: the element and environment injector trees side by side; selecting a component highlights the resolution path of each injected token; each injector lists its providers with type (class, value, factory, existing, multi). It answers "which injector wins" visually. No warning for the same service provided at two levels.
- Vue DevTools: the component inspector shows `provided` and `injected` keys with values per component. No container concept, no duplicate signal. Pinia stores are per app.
- React DevTools: context values appear per component through hooks, providers are tree nodes. No duplicate signal.
- IntelliJ (Spring): the Beans view lists beans per context with scope; gutter icons go between injection points and bean definitions; the inspection "Could not autowire. There is more than one bean of 'X' type" warns about ambiguity before running. Spring Boot `/actuator/beans` lists beans with scope and dependencies per context.

Take-away: none of the browser tools flags "one service, two instances"; the IDE inspection is the model for D1 to D3 (a fact on the row, details on demand). Angular's resolution path is what the inspector "from …" line already does; D4 makes it true in the late-registration case. "Used by" (`di-first-class`) matches IntelliJ's navigation to injection points.

## Decisions

### D1 "In N containers" on the row
Group containers by app (follow `parentId` to `root:N`). A row of app origin whose name, without a `#n` copy suffix, is in `ownNames.app` of another container of the same app shows `in <n> containers` after the name in `--warn`; title and accessible name add "also registered in <labels>". Framework rows follow D7.

### D2 Notice above the list
When the selected container's app has such names, one line under the list header: "<n> service(s) registered in more than one container: <names>" (first 3, then "+<m> more"); each name is a text link (Components-header style) that selects the first container holding it and that row, turning App on if needed and clearing a filter that hides it.

### D3 "Registered in" in the detail
For a marked row, the Registration section gains "Registered in" rows read with `listRegistrations` of each container that has the name: "<container> · <lifetime> · <created | not created yet>", each a link selecting that container and row. One sentence under them:
- two or more created: "<n> instances exist, one per container."
- one created, others singletons not created yet: "One instance, in <container>. <others> registered it too, but nothing resolved it there yet; the first resolve there creates a second instance."
- otherwise nothing.

### D4 Inspector answer for a registration never created
In `answerDependency`, when the nearest registration is a singleton with `instantiated === false` and a farther one holds an instance, the farther one is `answeredBy` and the nearer one joins `shadowed` (shown as "also registered in <owner> (not used)"). A component that exists already resolved its singleton dependencies, so a singleton nobody created cannot be what it got. Resolver keys (`lazy`, `newInstanceOf`, v1 `NewInstance.of`, …) keep today's text. Aurelia 1 `Lazy.of` and `Factory.of` resolve later, from the nearest registration, so they skip the rule and keep the nearest answer. About 170 bytes.

Rejected: an identity check of the component's field against each instance (that is `di-first-class` D2 and needs a field name; D4 covers constructor injection without it).

### D5 Matches elsewhere in the empty message
When the text filter hides every row of the selected container but other containers have matches (the tree counts already know), the empty message adds "Found in <labels>." with each label a link selecting that container. Panel only.

### D6 Budget
Hook about 90 bytes (D4); measured: 248,137 before, 248,260 after D4 (+123 bytes; the lifetime of every found registration is now read in the loop). The 249,800 bar; `di-first-class` reserves 850, which leaves about 720 after both. D7 adds 0 bytes.

### D7 Framework services as their own group (user decision 2026-12-18)
The user: framework services, such as a feature's own `IEventAggregator`, are covered too, as their own group, so app services stay quiet by default. Panel only, from `ownNames.framework`:
- A framework row whose name is also a framework registration of another container of the same app gets the same "in <n> containers" marker, title and accessible name as D1.
- These names count only while the Framework chip is on (default off). With Framework on, the notice gets a second line under the app line: "Framework: <n> service(s) registered in more than one container: <names>" (same links, first 3, "+<m> more"; a link turns Framework on when needed). With Framework off nothing about framework names is shown.
- Names Aurelia puts into every component container (per-component providers such as `INode`, `IController`, `IHydrationContext`, `IRenderLocation`; the probe's 12 framework duplicates minus `IEventAggregator`) are never marked. They live in one panel constant; task 1.2 takes the list from both fixtures before it is written.
- On the fixtures the group holds `IEventAggregator` (v2, `service-scope` and Root) and `EventAggregator` (v1, `service-scope` and Root).
- Probe (task 1.2, 2026-12-18, `listContainers` on v2 `/` and `/?twoApps`, v1 `:4175/` and `/?twoApps`, throwaway spec deleted). v2 app 1, framework names in more than one container: `IContainer`, `INode`, `Element`, `HTMLElement` (Root, service-scope, di-modes), `IController`, `Instruction`, `IRenderLocation`, `IViewFactory`, `IAuSlotsInfo`, `IHydrationContext` (service-scope, di-modes) and `IEventAggregator` (Root, service-scope). v2 app 2 and both v1 apps' second root: none. v1 app 1: only `EventAggregator` (Root, service-scope); v1 lists no per-component providers. App origin: v2 `uo` (ScopedCounter; Root, service-scope), v1 `ScopedCounter` (service-scope, di-modes). The panel constant is the ten v2 per-component names above; `IEventAggregator` / `EventAggregator` is the only other framework duplicate.

Not built: listing a container whose own registrations are all framework ones (problem 7). It needs a hook change to `ownsRegistrations` and this round's hook bytes are spent; a backlog row records it.

### D8 Deliberate per-component instances (user decision 2026-12-18)
A deliberate second instance (v1 `NewInstance.of`, v2 `newInstanceForScope`, a feature's own service) gets the marker too. The marker states a fact in `--warn` text with no icon and no error colour; the D3 sentence ("<n> instances exist, one per container.") says it is by container, not a fault.

## Fit with other changes

- `di-first-class`: its risk "Owner differs between the two lists" (task 1.1) is settled by this probe: the Root resolver holds the ScopedCounter instance `service-scope` got; `service-scope`'s own registration was never created. D4 fixes the declared row; its held rows must name the Root. Its "Used by" (D4 there) sits in the same detail, after "Registered in". Either order builds; both touch `services-tab.ts|html` and `di-snapshot.ts`, so the second rebases. No shared spec requirement (`di-first-class` only adds requirements to `di-introspection` and `services-tab`).
- Tab name: Services stays (user decision 2026-12-18), so no label, Alt+S or e2e tab-list change here.
- `panel-tab-groups`: no overlap; Services moves next to Components, nothing in this change depends on its place.
- `overview-at-a-glance`: no overlap. A later "Services" fact there could read "1 service in 2 containers" from the same panel computation; not part of this change.

## Risks / Trade-offs

- [Two different classes with the same minified name in two containers] → a false marker; rare (a bundle gives unique names); the detail shows lifetimes and states, so the user can tell.
- [Deliberate per-component instances (`NewInstance.of`, a feature's own service)] → the marker is a fact, not an error; the sentence says "one per container".
- [Large apps with many component containers] → D1 is a set lookup over `ownNames.app`; D3 reads only the containers that have the selected name.
