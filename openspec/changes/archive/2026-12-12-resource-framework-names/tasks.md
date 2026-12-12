# Tasks

TDD: write the failing test or the baseline first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline

- [x] 1.1 On the starting commit: `hook.js` bytes, hook install time and page heap (`HOOK_MEASURE=1`), both fixtures; numbers in `design.md`.

## 2. Generator

- [x] 2.1 Failing unit test: the pinned set (D3) is a subset of `FRAMEWORK_RESOURCES`.
- [x] 2.2 Extend `scripts/gen-framework-names.ts` (D2); run it; commit the generated file.

## 3. Hook

- [x] 3.1 Failing unit tests: a two-character app class registered as `custom-element:my-card` is not framework; a two-character class registered as `custom-attribute:if` is framework; an unminified framework class is framework through `FRAMEWORK_NAMES`.
- [x] 3.2 `isV2Framework(Type, kind, name)` and its caller; drop the length rule and the `shortcut:` (D1).

## 4. e2e and docs

- [x] 4.1 e2e: the Resources tab on the v2 production build (4174, minified) lists `user-card` as app and, with Framework on, `if` as framework.
- [x] 4.2 Guide Resources: replace the two-character sentence with the registered-name rule and the same-name note (D4); Antora `resources.adoc`.

## 5. Close

- [x] 5.1 Re-measure 1.1 on the last commit; `tests/hook-build.spec.ts` passes; numbers in `design.md`.
- [x] 5.2 `openspec validate resource-framework-names --strict`.
- [x] 5.3 Senior Engineer code-quality review; fix should-fix findings. Ran in round 34 (roadmap round 34 status line); no actionable finding, nothing to fix; ticked at the archive.
- [x] 5.4 `bun run build` so `dist/` is current.
