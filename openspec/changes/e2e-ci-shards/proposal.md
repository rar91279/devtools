## Why

The E2E job takes about 36 minutes on GitHub Actions (main, run 51187185057: 975 passed, 36.1 min) in one job with one worker. Feedback after a push comes late, and the job sits close to its 60-minute stop.

## What Changes

- `.github/workflows/e2e-tests.yml`: the `e2e` job runs as a matrix of 4 shards (`--shard=${{ matrix.shard }}/4`, `fail-fast: false`), each with its own fixture install, build and Xvfb run as today. Each shard uploads a Playwright blob report and its `test-results/` traces under a shard-named artifact.
- A `merge-reports` job (`needs: e2e`, `if: ${{ !cancelled() }}`) downloads the blob reports and writes one html report and one `results.json` with `bun x playwright merge-reports`, uploaded as `playwright-report` as today.
- `e2e/reporter.ts`: on CI with a shard, `github` plus `blob`; on CI without a shard and locally, as today.
- No new dependency (Playwright's own `--shard`, `blob` reporter and `merge-reports`); `workers: 1` and `fullyParallel: false` stay, so a spec file stays in one shard and keeps its shared browser and order. Spec behaviour unchanged.

## Capabilities

### Modified Capabilities
- `e2e-test-servers`: "CI runs only for code and keeps reports" covers shards and the merged report.

## Impact

`.github/workflows/e2e-tests.yml`, `e2e/reporter.ts`, `tests/e2e-workflow.spec.ts`; `docs/team/` test notes if they name the CI job. Verified locally only by the unit test on the YAML and `bun x playwright test --config=e2e/playwright.config.ts --list --shard=i/4` for i = 1..4 (no Playwright run). The real check is the next push, which the user decides. No product code, 0 hook bytes.
