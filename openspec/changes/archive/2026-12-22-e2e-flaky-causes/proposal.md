## Why

The user wants flaky tests fixed first. On CI, the same code went from 2 to 8 failures and up to 19 flaky tests when the runner was slower: d1eff187 changed only fonts. In the headed run none of the 46 CI-flaky tests failed (138 of 138 passed), so the causes are timing on a slow runner. Most of them are the same race: a spec acts as soon as `panel-app` has `$au`, but hook.js (259 KB) may still be installing. CI also leaves no trace of the panel, runs the full suite twice for every push (docs-only pushes too), never cancels old runs, and keeps nothing from a run that is green with flaky tests. Review round 86: H2, H3, H4, H9, H10, H11, D-1 to D-5.

## What Changes

- An opt-in `SLOW=<rate>` switch in `launchWithDevTools` that sends `Emulation.setCPUThrottlingRate` to the app page and to the DevTools and panel targets, so QA can reproduce a slow runner locally.
- One `openPanelReady(port, app, methods?)` helper (with `waitForHook(app, methods)`) in `e2e/helpers/devtools-cdp.ts`. It waits for the panel's `$au`, for the hook methods the test needs in the page, and for the panel to report the app as detected. The CI-flaky specs switch to it in place of their own `$au` check and inline `hook()` calls.
- Condition waits replace fixed reads and `waitForTimeout` in the CI-flaky specs: wait for `@init` before the store click, wait for the message log to record, wait for the row before Caused by, poll the performance flag and the toolbar.
- `realKey` waits until the panel frame has focus on the target before it sends the key, and sends the key once more if the expected effect does not show.
- On a failure, real-DevTools specs attach a screenshot of the DevTools window, the panel's text (cut to 20,000 characters) and its console errors.
- CI: `paths-ignore` for docs, openspec and Markdown; `concurrency` with cancel-in-progress; `timeout-minutes: 60`; the html and json reporters on CI; uploads run unless the run was cancelled.

## Capabilities

### Modified Capabilities
- `e2e-test-servers`: a readiness wait, the slow switch, failure attachments and the CI run rules.

## Impact

Files touched:
- `e2e/helpers/devtools-cdp.ts`
- about 15 CI-flaky specs
- `e2e/playwright.config.ts`
- `.github/workflows/e2e-tests.yml`

No product code, no hook bytes, no new dependency. Developers never run Playwright; QA runs the flaky specs with `SLOW=4` and `--repeat-each=3`.
