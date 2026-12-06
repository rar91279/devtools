## Why

"It broke after an update" is the most common complaint about every framework devtools, and nothing here runs against an Aurelia 2 newer than the fixture's pinned `2.0.0-rc.2`. Evaluate and Log to console build a function with `new Function` in the page, which a Content Security Policy without `unsafe-eval` blocks; that case is untested and shows a raw error. The tree has no test under heavy churn, and no test starts an app after the round 14 pre-hook stand-down (3 s after load). Round 15 draft item 1, backlog round-15 #1, architecture §20.5 risk "late start".

Roadmap feature id: `compat-checks` (roadmap "Next: round 15", item 6; architecture §21 R15-6).
Dependencies: round 14 `quiet-on-other-sites` (built). Runs last in round 15 so its checks cover the round's other items.

## What Changes

- A separate e2e command runs a smoke set against Aurelia 2 `latest` or `next`, installed from npm into its own fixture folder; it is not part of the default run.
- On a page whose CSP blocks `eval`, Evaluate and Log to console say "This page's Content Security Policy blocks Evaluate."; the rest of the extension keeps working.
- Default suite: a strict-CSP run, a tree stress test and a late-start test.

Aurelia 1: the CSP message applies the same; the compat run is Aurelia 2 only.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Evaluate on a strict CSP page".
- `console-references`: ADDED "Log an expression on a strict CSP page".
- `aurelia-detection`: ADDED "App that starts after the pre-hook stood down", "Compat run against new Aurelia 2 releases".
- `component-tree`: ADDED "Tree stays exact under churn".

## Impact

`src/hook/install.ts` (`evaluateInComponentContext`), `src/hook/console-refs.ts` (`logExpression`), `src/sidebar/components/inspector-view.ts` (message), unit tests; v2 fixture: `?stress` page section (rebuild `dist` and `dist-prod`); new `e2e/compat/playwright.config.ts`, `e2e/compat/prepare.ts`, `e2e/compat/smoke.spec.ts`, `e2e/fixtures/aurelia-app-compat/` (`package.json`, `vite.config`, no committed lock file; `.gitignore` entry); new default-suite specs `e2e/tests/csp-devtools.spec.ts`, `e2e/tests/tree-stress-devtools.spec.ts`, `e2e/tests/late-start-devtools.spec.ts`. User guide "Troubleshooting" (strict CSP, late start), `docs/team/` testing notes for the compat command; Antora `troubleshooting.adoc`.
