# Tasks

Behaviour-neutral refactor. Before starting, record the baseline: `bun test` pass count, `bun run build`, `wc -c dist/build/prehook.js` and `sha256sum dist/build/prehook.js`. Every group ends with `bun test` and `bun run lint` green. E2E: `bun x playwright test --config=e2e/playwright.config.ts` (headless; never `HEADED`; never touch ports 4180/4181).

Starts after round 19 and its QA (including `round-19-leftovers`).

## 1. Expression module (D1)

- [ ] 1.1 New `tests/hook-expression.spec.ts`: `unparseExpression` of an access-member chain, a value-converter and binding-behaviour expression, a call with arguments, an interpolation; `evaluateAstNode` of `a.b` against a scope with an override context; `extractReferencedNames` of `a.b + c(d)`. Written against `install()`-era behaviour (copy the expected texts from the existing tests and fixtures), so it passes before and after the move.
- [ ] 1.2 Move the eight functions to `src/hook/expression.ts` (one commit, bodies unchanged); point the test at the module.

## 2. Debug values module (D2, D3)

- [ ] 2.1 Move the debug-value and collection functions into `createDebugValues(deps)` (one commit, bodies unchanged except `deps.`); list the captured names in the commit body.
- [ ] 2.2 Existing `hook-value-groups`, `hook-value-preview`, `hook-data-flow`, `hook-di`, `hook-instance-registry` specs pass unchanged.

## 3. Proof

- [ ] 3.1 `bun test`: the baseline count plus the new expression tests; no existing test edited.
- [ ] 3.2 `bun run build`; `dist/build/prehook.js` byte-identical to the baseline (`sha256sum`).
- [ ] 3.3 `grep -rln "_resolvers\?\b" src/hook` lists only `src/hook/v1.ts`; `prehook.spec.ts` and `hook-memory.spec.ts` green.
- [ ] 3.4 Full Playwright suite, headless, green; then `e2e/docs/screenshots.spec.ts`: every changed image differs only by timestamp or bundle-hash noise (revert those).
- [ ] 3.5 `wc -l src/hook/install.ts` in the commit body (expected about 650 lines fewer than at the start of the item).
- [ ] 3.6 Senior Engineer review: moved blocks shown as moved (`git diff --color-moved`), no behaviour change, no new export used only by tests.
