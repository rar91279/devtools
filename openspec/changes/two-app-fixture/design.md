## Context

Code read on HEAD `b5792b35`.

- `src/hook/apps.ts` `getAppRecords`: pre-hook apps first (start order), DOM scan (`$aurelia`, v1 `aurelia.root`) as fallback. Every per-app reader takes these records.
- Components: `getComponentTreeV2` builds one root per record (`v2Roots()` or `buildV1Tree(roots)`).
- Messaging: `readMessagingSnapshot` maps records to apps; the tab shows "App 1", "App 2" only with two apps (unit-tested).
- Services: `listContainers()` labels the second root "Root container (app 2)" (unit-tested).
- Router: `findRouter(records)` returns the first record with an `IRouter` (v2) or v1 router and skips records without one.
- Fixture: `e2e/fixtures/aurelia-app/src/main.ts` starts one app on `<app>`; the v1 fixture boots through `aurelia-app="main"` on `<body>`.

## Decisions

**D1 Second v2 app.** `?twoApps` in `main.ts`: after the first app starts, append `<second-app>` to `body` and start `new Aurelia().register(SecondNote, Registration.singleton(SecondService, SecondService)).app({ host, component: SecondApp }).start()`. `SecondApp` (inline template) renders `<second-note>`, injects `IEventAggregator` and subscribes to `second:ping`. Distinct names (`second-app`, `second-note`, `SecondService`, `second:ping`) so no existing test that finds `counter` or `AuthService` by name can hit the second app. Started after the first app, so it is App 2 everywhere. The second app has no router and no store on purpose: it tests that the readers skip an app without them.

**D2 Second v1 app, if cheap.** In the v1 `configure`, after `setRoot`, when `?twoApps`: `new Aurelia(aurelia.loader)`, `use.standardConfiguration()`, `start()`, `setRoot(PLATFORM.moduleName('second-app'), host)` on a `<div>` appended to `body` (v1 sets `host.aurelia`, which `getAppRecords` scans). Time box one hour; if `aurelia-pal` or webpack fights it, record why in Results and drop the v1 scenarios. Rebuild `dist/` of the fixture before e2e.

**D3 Verify first.** Before any product edit, run the new e2e spec and record per tab what it shows. Only a red scenario leads to a product change, with a unit test that fails on HEAD first.

**D4 One spec file**, `e2e/tests/two-apps-devtools.spec.ts`, using the helpers in `e2e/helpers/devtools-cdp.ts` like `iframe-apps-devtools.spec.ts`. Test names start with "Two apps" so `bun x playwright test --config=e2e/playwright.config.ts "Two apps"` runs them.

## Results

(to fill while building: what each tab showed on HEAD, bugs found and fixed, v1 outcome)

## Risks

- A second app may change counts in existing tests that load the fixture: it only starts with `?twoApps`, so no existing test sees it.
- Starting two apps could expose order-dependent pre-hook capture: D3 records it before any fix.
