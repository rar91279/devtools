## Context

HEAD `0ecfd033`. `.github/workflows/e2e-tests.yml`: one `e2e` job (ubuntu-latest, `timeout-minutes: 60`, concurrency per ref, `paths-ignore` for docs, openspec and Markdown), steps: checkout, Node 22, Bun 1.4.2, `bun install --frozen-lockfile`, `bun x playwright install chromium --with-deps`, `bun run e2e:fixture:install`, `bun run build`, `xvfb-run … bun x playwright test --config=e2e/playwright.config.ts` with `CI: true`, upload `playwright-report/` and `test-results/` on `!cancelled()`. `e2e/playwright.config.ts`: `fullyParallel: false`, `workers: 1`, `retries: 2` on CI, reporter from `e2e/reporter.ts` (CI: `github`, `html`, `json` to `test-results/results.json`). `@playwright/test` ^1.62.1 (blob reporter and `merge-reports` built in). `tests/e2e-workflow.spec.ts` reads the YAML.

## Verify first

1. `bun x playwright test --config=e2e/playwright.config.ts --list --shard=i/4` for i = 1..4: the four lists together equal the full `--list` (1,016 tests at round 90), with no test in two shards and no spec file split across shards. Write the per-shard test counts and the biggest file per shard here. `--list` starts no browser and no test (the fixture web servers may start; that is allowed, it is not an e2e run). If `--list` would run the global setup or a build, stop and record it.
2. Estimate the time per shard from the round 90 QA per-file times if available (or test counts); if one shard holds clearly more than a third of the time (for example `aurelia1-devtools.spec.ts` alone), say so here; do not reorder or split spec files in this change.
3. Check that `actions/upload-artifact@v4` needs a distinct name per shard and that `actions/download-artifact@v4` with `pattern` and `merge-multiple: true` collects them.

## Decisions

**D1 Four shards.** `strategy: { fail-fast: false, matrix: { shard: [1, 2, 3, 4] } }`; the run step adds `--shard=${{ matrix.shard }}/${{ strategy.job-total }}`. `timeout-minutes: 60` stays per shard job. Each shard installs and builds itself (no cross-job build artifact: simpler, about 2 minutes each).

**D2 Reports.** With `SHARD` set in the step env, `e2eReporter` returns `[['github'], ['blob']]` (blob to `blob-report/`). Each shard uploads `blob-report/` as `blob-report-<shard>` and `test-results/` as `test-traces-<shard>` (both `if: ${{ !cancelled() }}`, retention 7 days). A `merge-reports` job (`needs: [e2e]`, `if: ${{ !cancelled() }}`) checks out, installs (`bun install --frozen-lockfile`, no browsers), downloads `blob-report-*` with `merge-multiple: true` into `all-blob-reports/`, runs `bun x playwright merge-reports --reporter=html,json all-blob-reports` with `PLAYWRIGHT_JSON_OUTPUT_NAME=test-results/results.json`, and uploads `playwright-report/` as `playwright-report` and `test-results/results.json` as `results` (retention 7 days).

**D3 Spec behaviour unchanged.** `fullyParallel: false` and `workers: 1` stay; Playwright then shards by whole spec file, so `beforeAll` browsers and serial order inside a file are kept. Fixture ports (4173-4175) are per runner, so shards do not share servers.

**D4 Unit test.** `tests/e2e-workflow.spec.ts`: the matrix has 4 shards with `fail-fast: false`; the run step passes `--shard=${{ matrix.shard }}/${{ strategy.job-total }}`; each upload in the `e2e` job runs on `!cancelled()` with a shard-named artifact; the merge job needs `e2e`, runs on `!cancelled()` and uploads the html report; `e2eReporter` returns `github` plus `blob` with a shard and the old reporters without.

## Copy

None.

## Risks

- Uneven shards (Verify 2): the slowest shard sets the time; still well under 36 minutes. Rebalancing is a later step.
- The merged html report keeps retries and flaky marks; the `github` annotations come per shard.
- Four runners use four times the setup minutes: accepted for the shorter wall time.
