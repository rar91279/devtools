# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. CSP message

- [x] 1.1 Hook unit: with a `Function` stub that throws `EvalError`, `evaluateInComponentContext` returns `{ success: false, error: 'csp' }` and `logExpression` returns `{ error: 'csp' }`; a `SyntaxError` keeps its text.
- [x] 1.2 Inspector unit: `error: 'csp'` shows "This page's Content Security Policy blocks Evaluate." in a `role=alert` element (compare text, never DOM elements with `toBe`).
- [x] 1.3 Implement D1.

## 2. Default-suite e2e

- [x] 2.1 v2 fixture: `?stress` section with "Toggle stress" (D3); rebuild `dist` and `dist-prod`; normalise the fixture `bun.lock` if it changes (no private-registry.example URLs).
- [x] 2.2 `csp-devtools.spec.ts` (D2), `tree-stress-devtools.spec.ts` (D3), `late-start-devtools.spec.ts` (D4); each passes `--repeat-each=3`.

## 3. Compat run

- [x] 3.1 `e2e/fixtures/aurelia-app-compat/`, `e2e/compat/prepare.ts`, `playwright.config.ts`, `smoke.spec.ts` (D5); `.gitignore` for its `node_modules`, `dist` and lock file.
- [x] 3.2 Run with `AURELIA_TAG=latest` and `AURELIA_TAG=next`; write the installed versions and results into the round 15 status line.

## 4. Docs, build

- [x] 4.1 Sync `openspec/specs/component-inspector`, `console-references`, `aurelia-detection`, `component-tree`; user guide "Troubleshooting" (strict CSP pages, apps that start late) and the testing notes (compat command); Antora `troubleshooting.adoc`.
- [x] 4.2 `bun run build`.
