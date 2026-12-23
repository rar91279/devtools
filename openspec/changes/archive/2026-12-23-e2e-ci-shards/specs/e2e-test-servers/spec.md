## MODIFIED Requirements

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
