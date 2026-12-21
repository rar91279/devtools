## Context

Read on HEAD `388bff47`. Bytes (built, `dist/` current): `build/hook.js` 254,360 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 of 4,096. This change is panel CSS and e2e only.

CI (read-only): run 50898326674 on `e60ef0f6`: 947 passed, 3 failed, 3 flaky, 39 skipped. Run 50897940834 (`4455bdfc`) was still running at planning time. Never rerun or dispatch a workflow.

## Verify first

1. `gh run list -R rar91279/devtools --workflow e2e-tests.yml --branch feat/aurelia-panel -L 3` and `gh run view <id> -R rar91279/devtools --log-failed` on the newest completed run: list the tests that fail after retries and those flaky. Read only.
2. `aurelia1-devtools.spec.ts:482`: confirm the filter still holds `^page load \/`; grep `e2e/` and `e2e/docs/` for `page load` (the shape) and fix every stale one. Leave `docs/antora/modules/ROOT/pages/timeline.adoc` alone (the user's uncommitted work; it still says "page load /users/1").
3. Router history: `router-tab.css:224` sets `overflow: visible` on the header cells; a flex item with visible overflow keeps `min-width: auto`, so its min-content (label plus handle) can push it past `--col-time` (84px from `timeline-tab.css:147`). Confirm which rule makes the header 3px wider (computed styles in a unit fixture are not enough; read the CSS and compare with d35c4d6f's Store and Messaging rules).

## Decisions

**D1** Fix the stale regex to `^Page loaded at \/`; the "exactly one Page loaded at row" check stays.

**D2** Router history header cells get the width rules of their row cells (as d35c4d6f did for Store and Messaging): `min-width: 0` (or the row's font on a ch-sized cell) so `--col-time` sets both; the label keeps the UI font.

**D3** For each flaky test with a visible cause in the CI log, fix the cause (wait for the hook or panel state that the next step needs, poll a value instead of reading it once). Do not raise timeouts as a fix. A flaky test without a visible cause is listed in the commit body with the run id for QA.

## Not done

- ASK USER 1 (dialog State words) stays a question; nothing is built.
- No workflow rerun; QA reads the next CI run.
