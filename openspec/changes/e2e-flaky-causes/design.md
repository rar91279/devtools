## Context

HEAD `9cb18d86`. `src/devtools/devtools.ts:458`: `panel.onShown` calls `installHooksIfAllowed()`, which fetches hook.js and evaluates it. Until that finishes, the prehook's stub global exists but has no methods. The panel answers "DevTools hook not available" (`sidebar-debug-host.ts:156`), and CI logs show `configureTimeline is not a function`. `exclude-rules-devtools.spec.ts:30` guards with `?.configureTimeline?.()`; 43 specs have their own `hook()` helper that does not. CI artifacts hold only the app page.

## Verify first

1. Grep `e2e/tests` for `panel-app')?.$au` and for `__AURELIA_DEVTOOLS_GLOBAL_HOOK__.` calls without `?.`. List the specs from the review table (backlog "Round 86") that act right after the `$au` check.
2. Read each CI-flaky assertion line named in `docs/team/review-round-86-2026-12-22.md`, and confirm the step before it acts without waiting for the state it needs.
3. open-in-editor:194 and site-access:91 and :107: read what the spec waits for before the click. If it does not wait for the panel to have read the page's scripts (the locator), wait for that. If the cause stays unclear, leave the limit unchanged and list the test for QA's `SLOW=4` run. Never raise a timeout as the only fix.
4. agent-tools:229 and profiler:380 have product causes: see `flaky-product-causes`.

## Decisions

**E1 Ready helper.** `openPanelReady(port, app, methods = ['getComponentTree'])` returns the panel `Cdp`. It polls `!!document.querySelector('panel-app')?.$au`. Then it polls `app.evaluate(m => m.every(n => typeof __AURELIA_DEVTOOLS_GLOBAL_HOOK__?.[n] === 'function'))`. Last, it waits for the panel status `detected`, read from the shell, not from page text. A spec that needs `configureTimeline` or `getStoreLog` passes those names.

**E2 Slow switch.** `SLOW` is read in `launchWithDevTools`. When it is set, `Emulation.setCPUThrottlingRate { rate }` goes to every page target the helper connects to. It is off by default, so CI and local runs are unchanged.

**E3 Keys.** `realKey` first polls `document.hasFocus() && document.activeElement === target` in the panel frame (at most 2 s). It takes an optional `effect` check and sends the key once more when the check is still false after 1 s.

**E4 Failure attachments.** `launchWithDevTools` keeps the panel `Cdp`s and a console-error buffer. Each spec file that uses it calls `attachOnFailure(testInfo, devtools)` in `afterEach`, or a fixture wraps that. On `testInfo.status !== testInfo.expectedStatus` it attaches `Page.captureScreenshot` of the DevTools target, the panel's `document.body.innerText` and the errors.

**E5 CI.**
- `on.push.paths-ignore` and `on.pull_request.paths-ignore`: `['docs/**', 'openspec/**', '**/*.md']`.
- `concurrency: { group: e2e-${{ github.ref }}, cancel-in-progress: true }`.
- `timeout-minutes: 60`.
- `reporter`: `process.env.CI ? [['github'], ['html', { open: 'never' }], ['json', { outputFile: '../test-results/results.json' }]] : 'html'`. The json path is resolved against the config folder `e2e/`, so it climbs to the root `test-results/` the workflow uploads.
- Both uploads run `if: ${{ !cancelled() }}`.
- Sharding is deferred.

## Not done

- Replacing `waitForTimeout` outside the CI-flaky specs.
- Sharding.
- Rerunning CI. QA reads the next run.
