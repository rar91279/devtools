# End-to-end tests

Playwright specs that load the built extension (`dist/`) into Chrome with the real DevTools and drive the fixture apps. Build first (`bun run build`); `bun run test:e2e` builds and runs the suite.

```sh
bun x playwright test --config=e2e/playwright.config.ts router-devtools services
```

Select specs by name (a part of the file name), not by file path: a path finds no tests on Windows. One worker, no retries locally, two on CI.

On GitHub Actions the e2e job runs in 4 shards (`--shard=n/4`, whole spec files per shard). Each shard uploads a blob report (`blob-report-n`) and its traces (`test-traces-n`); the `merge-reports` job joins the blob reports into one html report (`playwright-report`) and `results.json` (`results`). Check the split with `bun x playwright test --config=e2e/playwright.config.ts --list --shard=1/4`.

## Fixtures and ports

| Port | App | Started by |
|---|---|---|
| 4192 | `fixtures/aurelia-app`, Aurelia 2 development build (`baseURL`) | `playwright.config.ts` |
| 4174 | `fixtures/aurelia-app`, Aurelia 2 production build | `playwright.config.ts` |
| 4175 | `fixtures/aurelia1-app`, Aurelia 1 | `playwright.config.ts` |
| 4178, 4193, 4194 | `fixtures/aurelia-app` on a Vite dev server of the test's own | `helpers/dev-server.ts` |

A real Vite dev server starts an editor when its `/__open-in-editor` is asked, and the Editor button asks it while no editor is chosen. So start one only through `startDevServer`: its config `vite.e2e.config.ts` puts a stand-in there, and the helper throws when the stand-in does not answer.

Outside CI Playwright reuses a server that already answers on a port, so rebuild a fixture after you change it (`bun run build` in its folder). `bun run e2e:fixture:install` installs the Aurelia 2 fixture once. The docs screenshots have their own config: `e2e/docs/playwright.config.ts`.

## The real agent client

`agent-real-client` starts the published chrome-devtools-mcp, pinned in `helpers/mcp-client.ts` and fetched by `npx` (never in a package.json), without usage statistics and with temporary profiles. When npx cannot fetch it, the spec is skipped and names the reason. Do not rebuild `dist/` while it runs: the browser then finds a file missing.

## The debugging jobs of an agent

`agent-jobs` solves ten seeded faults with our tools on both fixtures and prints the calls and characters each one takes. `?fault=1` to `?fault=10` opens the fixture as a small shop with that fault (`src/shop`, part of the main script); the questions and answers are in `helpers/agent-jobs.ts`, the results in `docs/team/agent-jobs-2026-12.md`.

## How Chrome runs

| Switch | Effect |
|---|---|
| `HEADED=1` | Chrome in a visible window instead of `--headless=new` (`bun run test:e2e:headed` and `test:e2e:debug` set it) |
| `SLOW=<rate>` | throttles the CPU of the app page and every DevTools page by that rate (4 is a slow CI runner) |
| `CI` | set by CI: retries, `forbidOnly`, no server reuse |
| `SHARD=<n>` | set by the CI shard jobs: a blob report instead of the html and json reports |

## Opt-in measurements and checks

Skipped unless the switch is set. They print their numbers; "bar" is what the spec asserts, if anything. The time is the spec's timeout, an upper limit.

| Switch | Spec | Measures | Bar | Time |
|---|---|---|---|---|
| `HOOK_MEASURE=1` | `hook-size` | hook install time and page heap, tree read and inspect on 1,000 and 5,000 components, `tr` cost, Data flow, recording cost and Reload and record | prints only (the byte bars in the same spec always run) | up to 10 min per test |
| `RELOAD_REPEAT=<n>`, `PROFILE_REPEAT=<n>`, `EXCLUDE_RULES=<n>` | `hook-size` | repeat counts and exclude rules for the `HOOK_MEASURE` runs | | |
| `HOOK_FILE=<path>` | `hook-size` | the hook.js checked against the byte bar (default `dist/build/hook.js`; the tests in real DevTools always load `dist/`) | 260,000 bytes | seconds |
| `MEASURE=1` | `child-event-aggregators`, `dev-server-editor`, `open-in-editor`, `profiler-own-update-time`, `profiler-requests-on-track`, `update-highlighting` | snapshot read and recording cost, editor locator steps, Open in editor, Profiler recording cost, update flash cost | prints only | 30 s to 1 min each |
| `RELIABILITY_MEASURE=1` | `reliability-measure` | detection time, panel, pane and hook CPU per idle minute, heap growth | detection 1,000 ms, panel 300, pane 100, hook 50 ms per minute, heap 2 MB | `IDLE_MINUTES` (5) + 3 min |
| `IDLE_MINUTES=<n>` | `reliability-measure` | idle minutes for `RELIABILITY_MEASURE` | | |
| `SOAK=1` | `soak` (`bun run e2e:soak`) | a busy page with the panel recording: the panel answers, buffers stay at their caps | Components refresh 2 s; message, activity, span, interaction and measure caps | `SOAK_MINUTES` (10) + 2 min |
| `SOAK_MINUTES=<n>` | `soak` | length of the soak | | |
| `STREAM_MEASURE=1` | `stream-measure` | stream cost in a second DevTools window | prints only | `STREAM_RUNS` (3) × (`STREAM_SECONDS` (60) + 90 s) |
| `STREAM_RUNS=<n>`, `STREAM_SECONDS=<n>` | `stream-measure` | runs and seconds per run | | |
| `TREE_MEASURE=1` | `tree-read-measure` | evals per tree read and click-to-row time | prints only | about 1 min |
| `TREE_CHANGE_MEASURE=1` | `tree-stress` | tree-change handler time for a 200-row toggle | prints only | up to 5 min |
| `INACTIVE_MEASURE=1` | `inactive-components` | tree read time with Show inactive components off and on | prints only | up to 10 min |
| `REQUIRE_AS_MEASURE=1` | `require-as` | tree read time on `?many=1000` and the Aurelia 1 home page | prints only | up to 10 min |
| `NAME_RULE_MEASURE=1` | `tree-name-rules` | Components search time with and without a name rule | prints only | up to 10 min |
| `SEARCH_COST_MEASURE=1` | `search-cost` | `sort:updates` with counts, a search series and heap growth | prints only | up to 10 min |
| `SELECT_MEASURE=1` | `select-cost` | picking the far row on 1,000 components | prints only | up to 5 min per fixture |
| `STORE_PIN_MEASURE=1` | `store-pin` | dispatch cost with and without a pin | prints only | up to 10 min |
| `STORE_KEEP_MEASURE=1` | `store-keep` | panel heap after 20 reloads of 50 dispatches (Aurelia 1) | prints only | up to 10 min |
| `STORE_KEEP=on` | `store-keep` | runs `STORE_KEEP_MEASURE` with Keep on reload on | | |
| `LOG_COST=1` | `log-cost` | panel cost of full Store and Messages logs | prints only | up to 5 min |
| `ORIGINS_BENCH=1` | `origins-cost` | cost of the stacks per publish and dispatch, stack characters and heap of full logs, for `docs/team/record-origins-cost.md` | prints only | up to 10 min per fixture |
| `DEPS_MEASURE=1` | `dev-deps-area` | prints stack, origin and framework-cell counts (the test runs anyway) | | |
| `LEAK_THROTTLE=<rate>` | `leak-check` | slows the page CPU like a loaded full run | | |
| `SERVICES_LOOP=<n>`, `SERVICES_THROTTLE=<rate>` | `services-first-visit` | repeats the first-visit scenarios, with CPU throttling | | |
| `ROW_LOOP=1`, `ROW_LOOP_PANELS=<n>` (25), `ROW_LOOP_THROTTLE=<rate>` (1) | `v1-row-flake` | opens the panel n times on Aurelia 1 and checks the rows | rows appear every time | 40 s per panel |
| `FAILED_ACTIVATION_PANELS=<n>` (25) | `failed-activation-row` | how many panels the failed activation row loop opens | | |
| `EDGE=1` | `edge-devtools` | loads the build in Microsoft Edge | the panel opens | about 1 min |
| `STORE=1` | `e2e/docs/screenshots.spec.ts` | writes the Chrome Web Store images instead of the guide images | | |

Unit benches, not Playwright: `TREE_BENCH=1 bun test tests/hook-tree-bench.spec.ts tests/tree-view-bench.spec.ts` times the hook's tree read on 1,000 and 5,000 components and the tree view applying 5,000 rows under happy-dom (bounds 100 ms and 2 MB).

The build has one more switch: `HOOK_SIZES=1 bun run build` lists the 15 largest modules of `hook.js`, `hook-plugins.js` and `hook-agents.js`.
