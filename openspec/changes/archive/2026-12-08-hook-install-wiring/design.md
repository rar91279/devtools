# Design

## Context

Measured at `af4f624`; names are binding, line numbers shift with round 19 and items 1-2.

- Component info: `getDomPath`, `createNodeId` (1090-1122), `detectControllerVersion`, `findControllerByKey` (1125-1195), override context (2047-2189), controller info (2190-2433), node and view lookups (3120-3144, 3166-3273). Property watchers: 1196-1323.
- App events: `listen(document, 'au-started' | 'aurelia-composed', …, true)` at about lines 320-321 (`tapRouters`), 324 (`messageLog.ensurePatched`), 331-334 (loop: `sendPageLoad`, `treeObserver.refresh`), 341-343 (`applyPerformanceTrack`, `updates.onTreeChanged`), 351-357 (only when record-on-start is armed: `untrap` + `stores.attachAll`, and the Aurelia 1 `profiler.adopt` one-liner, nit 5). Registration order today, per type, is the order the dispatcher keeps.
- `getAppRecords(window, pre)`: 21 uses in `install.ts`; `const appRecords = () => getAppRecords(window, pre)` is declared at line 276, after the `create*` deps that also need it.
- Dead: `detachAllPropertyWatchers` (hook member and function; no caller in `src`, `tests` or `e2e`); `findElementByComponentInfo` (hook member; only `tests/hook-instance-registry.spec.ts:155` calls it; `tests/sidebar-debug-host.spec.ts` asserts the host never does; spec `component-source-navigation` requires its reveal path removed).
- Round 19 assumption: `aurelia1-plugin-panels` grows `builtIns` with v1 records (`v1Records(getAppRecords(…))`); it stays in `install.ts` (plugin wiring) and uses `appRecords()`.
- Hook rules: `tests/hook-memory.spec.ts` (only `listen.ts` calls `addEventListener`), `prehook.spec.ts` (no `_resolvers` outside `v1.ts`), `hook-build.spec.ts`.

## Decisions

**D1 Component info module.** `createComponentInfo(deps)` in `src/hook/component-info.ts` returns `{ info, findByKey, overrideContextOf, overrideContextForNode, domPath, nodeId }`; `deps`: `getInstanceId`, `getControllerByInstanceId`, the debug values (item 1), the template snapshots (item 2) and what else the bodies capture (listed in the commit body). Bodies unchanged except `deps.`.

**D2 Property watchers module.** `createPropertyWatchers(deps)` in `src/hook/property-watchers.ts` returns `{ attach, detach }`; the hook keeps `attachPropertyWatchers` and `detachPropertyWatchers` as members, calling it.

**D3 One dispatcher.** In `install.ts`:

```ts
const APP_EVENTS = ['au-started', 'aurelia-composed'] as const;
const appHandlers = { 'au-started': [] as Array<() => void>, 'aurelia-composed': [] as Array<() => void> };
for (const type of APP_EVENTS) listen(document, type, () => appHandlers[type].forEach((run) => { try { run(); } catch {} }), true);
const onAppEvent = (run: () => void, types: readonly AppEvent[] = APP_EVENTS) => types.forEach((type) => appHandlers[type].push(run));
```

Every existing `listen(document, 'au-started' | 'aurelia-composed', …)` becomes `onAppEvent(…)` at the same place, so the per-type order is unchanged. The armed-only handlers register only when armed, as today. The Aurelia 1 adoption becomes `const adoptV1Roots = () => v1Records(appRecords()).forEach((record) => profiler.adopt(record.aurelia?.root))`, registered for `aurelia-composed` only. `grep -c "'aurelia-composed'" src/hook/install.ts` is 1 after the change (the `APP_EVENTS` list), and `'au-started'` likewise; other `listen` calls (`message`, `au-stopped`) are unchanged.

**D4 `appRecords` once.** `appRecords` moves above the first `create*` call and every `getAppRecords(window, pre)` in `install.ts` becomes `appRecords()`; `grep -c "getAppRecords(window, pre)" src/hook/install.ts` is 1 (its definition).

**D5 Dead methods.** Remove `detachAllPropertyWatchers` (member and function) and `findElementByComponentInfo` (member and its test case). Architecture §4.1 drops both if listed.

**D6 Size budget.** `install.ts` ends at most 1400 lines (§26.2). If round 19 grew it so that 1400 is not reached with D1-D5, the Developer records the count and the largest remaining block in the commit body; no further cut in this item.

## Risks

- Order: a dispatcher that reordered handlers could change when the tree refresh runs against the router tap. D3 keeps registration order per type; the unit test pins it.
- The catch hides a bug of ours that used to surface as a page error. Accepted: §21 M1 says our code never throws into the page; the Errors layer records page errors, not ours.

## Outcome

- D1 deviation, as in items 1 and 2: `createComponentInfo(deps)` keeps the moved bodies byte-identical at their old indentation (deps destructured in the parameter list) and returns the old names `getDomPath`, `createNodeId`, `findControllerByKey`, `overrideContextOf`, `resolveOverrideContextFromNode`, `extractControllerInfo`, so no call site changed. `detectControllerVersion` is a plain export of `component-info.ts` (dedented), because `createTemplateSnapshots` needs it before the factory runs; the stale "Lifecycle Hooks" comment above it is gone. `hooks` is passed as `{ getNodeBindingInfo: (node) => hooks.getNodeBindingInfo(node) }` so the body still reads `hooks.getNodeBindingInfo` lazily. `createTemplateSnapshots` is now created before `createConsoleRefs`, which reads `findControllerByKey` when it is built.
- D2 deviation, same reason: `createPropertyWatchers({ emitDevtoolsEvent, findControllerByKey })` returns `attachPropertyWatchers` and `detachPropertyWatchers` and owns the `activePropertyWatchers` map. `emitDevtoolsEvent` stays in `install.ts` (also a hook member).
- D3: the dispatcher is written as `appHandlers` keyed by event, `appEvents = Object.keys(appHandlers)`, one `listen` per event, `onAppEvent(run, types = appEvents)`. Per-event handler order is unchanged. `adoptV1Roots` keeps today's filter (`record.version === 1 && profiler.adopt(record.aurelia?.root)`) instead of `v1Records`, so roots are adopted exactly as before. `grep -c "'au-started'"` and `"'aurelia-composed'"` in `install.ts` are not 1: besides the dispatcher's `appHandlers` line they appear in the `onAppEvent` type lists (`['au-started']`, `['aurelia-composed']`) and the unchanged `preHookTypes` list given to `createMemory` (4 and 3 at round 20 QA); the binding check is one `listen` per event (architecture §26.3).
- D4: `grep -c "getAppRecords(window, pre)" src/hook/install.ts` is 1.
- D5: both methods and the test case removed; architecture §4.1 never listed them.
- D6: `install.ts` went from 1843 to 1014 lines.
- `dist/build/prehook.js` byte-identical (sha256 `ee722e82...9424`). `bun test` 2681 pass: baseline 2677, minus the removed `findElementByComponentInfo` case, plus 5 in `tests/hook-app-events.spec.ts` (router tap before page load on both events, a throwing handler on both events, Aurelia 1 adoption when armed). The throw cases failed before D3 (the error reached `window` `error`).
- E2E: full suite 535 of 536 in one run; the failure, Router tab "10: empty history text and the navigating indicator" (no page load row), also fails on the pre-item hook (1 of 4 at `d1db3a4`) and passed 8 of 8 rerun on this item. Aurelia 1 specs (`-g "Aurelia 1|aurelia 1|v1"`, 67 tests) green three times. Docs screenshots 18 of 18; the 25 rewritten PNGs were byte noise and reverted.
