# Tasks

TDD order: write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181; rebuild a changed fixture before e2e).

## 1. Audit

- [ ] 1.1 Walk the D3 list on both surfaces, narrow and wide, v2 and v1 fixtures; write every mismatch into `design.md` "Audit result" with its fix.

## 2. Guard first

- [ ] 2.1 Add the D4 measuring helper to `e2e/helpers/` (compare numbers, never DOM elements with `toBe`).
- [ ] 2.2 `e2e/tests/inspector-devtools.spec.ts`: Internals > Controller first row not left of the header disclosure (the user's case); run it and see it fail on the current CSS.
- [ ] 2.3 Same for every Internals group with rows, at sidebar width and a wide panel width; v1 fixture Controller case.
- [ ] 2.4 Property depth: expanded object child and grandchild step 12 px each.
- [ ] 2.5 One panel tab spec per tab with nested detail sections (from the audit).

## 3. Fix

- [ ] 3.1 D1: one rule indents nested header and body together in `src/sidebar/sidebar-app.css`.
- [ ] 3.2 D2: remove or reduce the per-child compensations (`.flow-groups`, Open in Services button, `.dep-preview`, audit findings).
- [ ] 3.3 Fix the panel tab detail sections found in the audit with the same rule.
- [ ] 3.4 All tests of group 2 green; existing inspector, services, router, store, timeline e2e green.

## 4. Review, docs, build

- [ ] 4.1 Screenshot of Internals with Controller open on both surfaces, light and dark; UX designer check.
- [ ] 4.2 Regenerate the docs screenshots that show Internals (`e2e/docs/screenshots.spec.ts`); revert unrelated image noise.
- [ ] 4.3 Add this change's specs to `openspec/specs/component-inspector` and `openspec/specs/devtools-panel`.
- [ ] 4.4 Senior Engineer code-quality review; fix must-fix findings.
- [ ] 4.5 `bun run build`.
