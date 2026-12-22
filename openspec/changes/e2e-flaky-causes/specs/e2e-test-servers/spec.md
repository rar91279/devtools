## ADDED Requirements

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
The E2E workflow SHALL skip pushes that change only docs, openspec or Markdown, SHALL cancel an older run of the same ref, SHALL stop after 60 minutes, and SHALL upload the html and json reports unless the run was cancelled.

#### Scenario: Docs-only push [unit]
- **WHEN** the workflow file is read
- **THEN** push and pull_request carry `paths-ignore` for `docs/**`, `openspec/**` and `**/*.md`, the job has `timeout-minutes: 60`, and both upload steps run on `!cancelled()`
