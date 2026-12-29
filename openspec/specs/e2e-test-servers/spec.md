# e2e-test-servers Specification

## Purpose

Defines which ports the Playwright fixture servers use and when a server already running on one of them may be reused, so the suite never collides with, reuses or stops a developer's own server.

## Requirements

### Requirement: Dedicated fixture ports
The default Playwright suite SHALL serve the Aurelia 2 preview build on port 4192 with `--strictPort`, the production build on 4174 and the Aurelia 1 fixture on 4175, and SHALL never start, reuse or stop a server on 4173, 4180, 4181 or 5173. The v2 server command SHALL be set in the Playwright config, so the fixture's `package.json` scripts do not decide the port.

#### Scenario: Developer dev server on 4173 [e2e]
- **GIVEN** a `vite` dev server of the v2 fixture runs on port 4173
- **WHEN** the default suite runs `inspector-devtools.spec.ts`
- **THEN** the tests open `http://localhost:4192`, pass against the bundled preview build, and the server on 4173 still runs afterwards

### Requirement: Reuse only the fixture build
Before any test, the suite SHALL check every v2 fixture server it uses through `/__e2e-fixture`, which only the fixture's preview server answers, with the expected `outDir` (`dist` on 4192, `dist-prod` on 4174, `dist-docs` on 4176), and the v1 server through its page loading `/dist/app.js`. On a mismatch it SHALL fail before the first test with the port and what answered, and SHALL not stop that server.

#### Scenario: Dev server on the preview port [e2e]
- **GIVEN** a `vite` dev server of the v2 fixture runs on port 4192
- **WHEN** the default suite starts
- **THEN** it fails before the first test with "Port 4192 is served by something other than the e2e fixture" and the dev server still runs

#### Scenario: Preview build reused [e2e]
- **GIVEN** the fixture's preview build already runs on 4192
- **WHEN** the default suite starts locally
- **THEN** the server is reused and the tests run

#### Scenario: Marker answer [unit]
- **WHEN** the guard reads `{"fixture":"aurelia-app","outDir":"dist"}` for 4192, the fixture's `index.html` for 4192, or a refused connection
- **THEN** it passes, fails naming port 4192 and "index.html", and fails naming port 4192 and the connection error

### Requirement: Panel ready wait
Real-DevTools specs SHALL act on the panel only after the panel is mounted, the hook methods the test needs exist in the page, and the panel reports the app as detected. A single helper SHALL provide this wait.

#### Scenario: Record right after opening [e2e]
- **WHEN** a spec opens the Aurelia panel and clicks Record through the helper
- **THEN** `configureTimeline` was a function in the page before the click, and recording starts

### Requirement: Slow runner switch
An opt-in `SLOW=<rate>` switch SHALL throttle the CPU of the app page and the DevTools targets by that rate. Without the switch, runs SHALL be unchanged.

#### Scenario: Throttled run [e2e]
- **WHEN** QA runs a real-DevTools spec with `SLOW=4`
- **THEN** `Emulation.setCPUThrottlingRate` with rate 4 was sent to each connected page target

### Requirement: Panel state on failure
A failed real-DevTools test SHALL attach a screenshot of the DevTools window, the panel's text and its console errors.

#### Scenario: Failed panel test [e2e]
- **WHEN** a real-DevTools assertion fails
- **THEN** the test result has the three attachments

### Requirement: CI runs only for code and keeps reports
The E2E workflow SHALL skip pushes that change only docs, openspec or Markdown, SHALL cancel an older run of the same ref, SHALL run the suite in 4 shards (Playwright `--shard`, whole spec files per shard, `fail-fast` off), SHALL stop each shard after 60 minutes, and SHALL upload each shard's blob report and traces and one merged html report and json results unless the run was cancelled. Spec behaviour SHALL NOT change: one worker per shard, files not split.

#### Scenario: Docs-only push [unit]
- **WHEN** the workflow file is read
- **THEN** push and pull_request carry `paths-ignore` for `docs/**`, `openspec/**` and `**/*.md`, the e2e job has `timeout-minutes: 60`, and every upload step runs on `!cancelled()`

#### Scenario: Four shards [unit]
- **WHEN** the workflow file is read
- **THEN** the e2e job has a matrix of shards 1 to 4 with `fail-fast: false`, its run step passes `--shard=${{ matrix.shard }}/${{ strategy.job-total }}`, and its uploads carry the shard in the artifact name

#### Scenario: Merged report [unit]
- **WHEN** the workflow file is read
- **THEN** a merge job needs the e2e job, runs on `!cancelled()`, merges the blob reports with `playwright merge-reports` and uploads `playwright-report/`

#### Scenario: Shards cover the suite once [manual]
- **WHEN** `bun x playwright test --config=e2e/playwright.config.ts --list --shard=i/4` runs for i = 1 to 4
- **THEN** the four lists together are the full list, each test once, no spec file in two shards

### Requirement: Waits for the state read after a page change
A real-DevTools spec that changes the page (a reload, a typed URL, a move to another app) SHALL wait for the panel state it reads next, such as the field, the row or the selection, and SHALL NOT rely on a fixed wait or a longer timeout alone.

#### Scenario: Another app in the same tab [e2e]
- **WHEN** a spec moves the inspected tab from the Aurelia 2 fixture to the Aurelia 1 fixture with the Router tab open, with `SLOW=4`
- **THEN** the Navigate field is present and empty within the spec's wait, in 3 of 3 runs

#### Scenario: Show in Services right after a reload [e2e]
- **WHEN** the services-first-visit spec reloads the Aurelia 1 fixture and clicks the `service-scope` row before the new tree has replaced the old page's rows
- **THEN** it opens More actions only once the inspector shows `service-scope` (clicking the row again until then, as a user would), and Services selects the `service-scope` container

### Requirement: Headed scripts show the browser
`test:e2e:headed` and `test:e2e:debug` SHALL set `HEADED=1`, so Chrome runs in a visible window. `e2e:soak` SHALL select its spec by name, not by file path. Every `package.json` script and CI workflow step that runs a package binary SHALL use `bun x`, never `bunx`, so the scripts run on a Windows Bun install without the `bunx` shim.

#### Scenario: Scripts [unit]
- **WHEN** `package.json` is read
- **THEN** both scripts contain `HEADED=1`, and `e2e:soak` passes `soak` and no `e2e/tests/` path

#### Scenario: No bunx [unit]
- **WHEN** `package.json` scripts and `.github/workflows/*.yml` are read
- **THEN** none contains `bunx`

### Requirement: Opt-in switches are documented
`e2e/README.md` SHALL list every opt-in environment switch the e2e specs read, with what it measures, its bar and how long it takes, plus the fixture ports and `HEADED`.

#### Scenario: Every switch listed [unit]
- **WHEN** the switches read in `e2e/tests` are collected
- **THEN** each appears in `e2e/README.md`

### Requirement: Condition waits in the busiest specs
The sidebar, plugins, Aurelia 1 and console references e2e specs SHALL wait for the state they read next instead of waiting a fixed time. A fixed wait SHALL stay only where a test checks that something does not happen, with a comment that says so.

#### Scenario: Slow runner [e2e]
- **WHEN** QA runs `sidebar.spec.ts` with `SLOW=4`
- **THEN** every test passes, and the file has no fixed wait before a read of panel or page state

### Requirement: Condition waits in every spec
Every e2e spec under `e2e/tests` SHALL wait for the state it reads next instead of waiting a fixed time. A fixed wait SHALL stay only where a test checks that something does not happen, or where it is the measured window of a measurement spec, and SHALL carry a comment that says so. `e2e/docs/screenshots.spec.ts` is outside this rule.

#### Scenario: No unexplained fixed wait [unit]
- **WHEN** the `waitForTimeout` calls under `e2e/tests` are listed
- **THEN** each one has a comment on the line before it

#### Scenario: Slow runner [e2e]
- **WHEN** QA runs the touched spec files with `SLOW=4`
- **THEN** every test passes

### Requirement: Reads after reopening wait for the state
Real-DevTools specs SHALL wait with a poll for state a reopened panel restores, and SHALL wait for a control to exist before they write to it or click it, because the CDP `eval` helper returns `undefined` instead of failing when the expression throws.

#### Scenario: Columns kept after reopening [e2e]
- **WHEN** the Table columns spec reopens the panel on a new page
- **THEN** the Messaging subscriber detail and the Router history columns are each checked with a poll

#### Scenario: Router Go after the routes are read [e2e]
- **WHEN** an Aurelia 1 Router spec types a path and clicks Go
- **THEN** it first waits until the Navigate field is shown, which happens only after the tab has read the router

### Requirement: Polls that call the hook wait for it
Because `expect.poll` does not retry when its callback throws, a spec SHALL wait for the full hook (`waitForHook`) before it polls an expression that throws without the hook. After a page reload during a recording, a spec SHALL wait until the panel has resumed the recording and SHALL NOT press Record again.

#### Scenario: Agent tools right after opening the panel [e2e]
- **WHEN** QA runs `agent-tools-devtools` three times with `SLOW=4`
- **THEN** every test passes, and none fails with "reading 'tools'"

#### Scenario: Recording after a reload [e2e]
- **WHEN** QA runs `exclude-rules-devtools` three times on both fixtures
- **THEN** the hook records after the reload without a click on Record

### Requirement: An unsteady test is explained, not repeated
A browser test that failed and passed again without a change SHALL be made steady only by waiting for the state its next step needs, or by a fix in the product with a unit test. It SHALL NOT get a longer time limit, a retry or a fixed wait. When no cause is proven, the test SHALL stay as it is and `docs/team/backlog.md` SHALL say what was ruled out.

#### Scenario: Click while picking starts [e2e]
- **WHEN** a spec presses Pick and clicks a component in the page
- **THEN** it first waits until the outline of the page names that component

#### Scenario: Six known tests [e2e]
- **WHEN** QA repeats each of the six tests of round 102 ten times
- **THEN** each passes every time, or its row in the backlog is open with the new log
