## Why

The user (2026-12-18): "Feel free to review UX and DevEx of the Services tab." They also said the tab "has already helped 2 teams find double-initialised services that had to be singletons", and decided the tab keeps the name Services.

The review (design.md, probe on both fixtures) found that this job, the one the tab is valued for, has no direct signal today. A developer must know the service's name (in a production build the minified one, such as `uo`), type it in Filter services, read the per-container counts in the tree, and click each container to compare the Created column. Without the name, they click every container and compare lists by eye.

Worse, on the v2 fixture the inspector contradicts the Services tab on exactly this case. `service-scope` lists `ScopedCounter` in its `dependencies`, but Aurelia registers those after the constructor ran, so the injected instance came from a root registration made on the fly. Services shows Root "created" and service-scope "not created yet"; the inspector says "from service-scope · singleton, also registered in Root (not used)". Any component under `service-scope` that resolves `ScopedCounter` later gets a second instance.

Feature id: user request 2026-12-18 (Services review). No earlier backlog row.

## What Changes

- Services list: a row whose name is also an app registration in another container of the same app shows "in N containers" (warning colour), with the other containers in its tooltip and accessible name. Panel only, from the `ownNames` the container list already returns.
- Services list: a one-line notice above the list when the selected app has such names: "1 service registered in more than one container: ScopedCounter". Each name is a link that selects its row.
- Registration detail: a "Registered in" group listing every container of the app that registers the key, with its lifetime and state ("Root container · singleton · created"), each a link, and one sentence saying how many instances exist.
- Empty filter message: when the selected container has no match but others do, it names them as links ("Found in service-scope, di-modes.").
- Hook: when the nearest registration of an injected key is a singleton that was never created and a farther one holds an instance, the inspector names the farther one as the answer and lists the nearer one under "also registered in … (not used)". The inspector and Services then agree.
- Framework services (user decision 2026-12-18): a framework name in more than one container of the app (a feature's own `IEventAggregator`) gets the same marker and its own "Framework:" notice line, but only while the Framework chip is on, so app services stay quiet by default. Per-component providers (`INode`, `IController`, …) are never marked.
- Deliberate per-component instances (`NewInstance.of`) get the marker too, as a fact, not an error (user decision 2026-12-18).
- Not changed: the tab name (user decision 2026-12-18), the chips, the columns, the poll, the pre-hook.

Aurelia 1 and 2: both. On the v1 fixture the marker shows `ScopedCounter` in `service-scope` and `di-modes` (two `NewInstance.of` instances, on purpose); the detail sentence says so.

## Capabilities

### Modified Capabilities
- `services-tab`: the marker and notice for names in more than one container, "Registered in" in the detail, other containers in the empty filter message.
- `di-introspection`: which container answers a dependency when the nearest registration was never created.

## Impact

- `src/panel/tabs/services-tab.ts|html|css`, `src/hook/di-snapshot.ts` (`answerDependency`).
- Tests: `tests/services-tab.spec.ts`, `tests/di-snapshot*.spec.ts`, `e2e/tests/services.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts` (the Services and Dependency injection cases).
- Docs: `docs/user-guide.md` Services section (a short "Is it created twice?" how-to), `docs/antora/modules/ROOT/pages/services.adoc`, the shot `docs/antora/modules/ROOT/images/services.png`.
- `build/hook.js`: about 90 bytes (answerDependency only). No `src/shared/types.ts` change, no dependency, permission, manifest or pre-hook change.
