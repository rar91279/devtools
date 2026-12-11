# Tasks

TDD: the failing unit test first. Run `bun test tests/tokens.spec.ts tests/spacing.spec.ts tests/styles.spec.ts` and `bun run lint` (zero warnings). E2E headless, never `HEADED`, never ports 4180/4181.

## 1. Baseline

- [ ] 1.1 Failing unit test: the new pairs of D1 in `tests/tokens.spec.ts`; at least the dark `--syntax-string` on `--bg-active` fails. Record each ratio in `design.md` Results.

## 2. Fix

- [ ] 2.1 Dark token values for failing pairs (D2); the 0.6-opacity row swap if that pair fails; light values only if a light pair fails.
- [ ] 2.2 `tests/tokens.spec.ts`, `tests/spacing.spec.ts`, `tests/styles.spec.ts` pass.

## 3. Screenshots and close

- [ ] 3.1 The two dark screenshots (D3); retake images whose token changed, revert the rest.
- [ ] 3.2 Close the round 29 notes row in `backlog.md` with the test and both image paths.
- [ ] 3.3 `openspec validate dark-look-checks --strict`.
- [ ] 3.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 3.5 `bun run build` so `dist/` is current.
