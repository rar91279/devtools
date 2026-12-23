# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. `--list` is allowed (it runs no test); no Playwright test run. Never push, rerun or dispatch a workflow. No new dependency. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; results (per-shard counts) in design.md.

## 2. Build

- [x] 2.1 Unit first (`tests/e2e-workflow.spec.ts`, D4), then `e2e/reporter.ts` (blob with a shard).
- [x] 2.2 `.github/workflows/e2e-tests.yml`: shard matrix, per-shard uploads, merge job (D1, D2).
- [x] 2.3 Note in `docs/team/` where the CI job is described (if anywhere): 4 shards and the merged report. Done in `e2e/README.md` (no `docs/team/` page describes the CI job).

## 3. QA

- [x] 3.1 QA: unit, lint, build; the `--list --shard=i/4` check again; the full suite once headless as usual (config unchanged locally). The CI wall time is read after the user's next push (user's call).
