# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook and the hook are not touched; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure

- [ ] 1.1 Design D1 on the v2 dev server (spare port), the v2 production build and the v1 fixture; record the frame tables in design Results.
- [ ] 1.2 From 1.1, write the D2 branch into Results before any product edit.

## 2. Fix (K)

- [ ] 2.1 Failing unit test "Dev server deps stack names its area" with the frames 1.1 recorded (URL as served, origin as mapped): one cell "Framework (<area>)", not "Framework"; the existing `frameworkArea` and merge tests stay green.
- [ ] 2.2 The D2 branch 1.2 chose; 2.1 passes. Re-run the 1.1 dump on the dev server: no framework-only stack reads plain "Framework" unless none of its frames has an area; record in Results.

## 3. Docs

- [ ] 3.1 Design D3: retake `memory-creations.png`, rewrite its alt text in `docs/antora/modules/ROOT/pages/memory.adoc`; check the user guide's Memory section reads "Views 3" (no "of" outside the limit sentence).
- [ ] 3.2 `bun x openspec validate dev-deps-framework-area --strict`.
