# Tasks

TDD: the failing test first in each group. Re-grep every line reference before editing. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse-based picks; rebuild a changed fixture before e2e. Never assert DOM elements with `toBe`/`toEqual`. Pre-hook at most 3840 bytes (3753 today); `manifest.json` and `package.json` unchanged; no new dependency. Never a git worktree. Commit each finished group.

## 1. No bindings row on Aurelia 2 (defect 2)

- [x] 1.1 Failing unit test: the info of an Aurelia 2 component whose controller has `bindings` has no `bindings` property row, and an interpolated property keeps its expression hint; an Aurelia 1 component keeps its `bindings` row (passes before and after).
- [x] 1.2 D2: remove the `bindings` row block from the Aurelia 2 branch of `src/hook/component-info.ts`; 1.1 passes; `tests/hook-template-tags.spec.ts` still passes.
- [x] 1.3 Docs screenshots (`e2e/docs/playwright.config.ts`): `components.png`, `components-dark.png`, `cached-*.png`, `force-branch.png`, `more-actions.png`, `elements-pane.png`, `sources-pane.png` match round 38; revert noise-only changes and note any real change in Results.

## 2. Superseded selections fill a slot (defect 1)

- [x] 2.1 Failing unit test in `tests/sidebar-debug-host.spec.ts`: each `selectComponentByKey` eval calls `selectConsoleReference` in the page for the found component (run the expression against a stub hook); the finding 12 test "drops the answer of an earlier choice that arrives after a later one" still passes unchanged.
- [x] 2.2 D1: the selection eval records the console reference; 2.1 passes.
- [x] 2.3 `console-references-devtools` alone 10 of 10 (`--repeat-each=10` on the "panel selections fill $auN" test); Aurelia 1 tests of that spec once.

## 3. Close the change

- [x] 3.1 `openspec validate round-39-leftovers --strict` and `openspec validate --all --strict`.
- [x] 3.2 Senior Engineer code-quality review; fix should-fix findings. Review: approve, 2 findings, none actionable (round 40).
- [x] 3.3 `bun run build`; `dist/build/prehook.js` at most 3840 bytes; `dist/build/hook.js` under the bar.

## 4. Archive the round 39 changes

For each change: tick any open review or build task with a note from the round 39 reviews and `git log`; confirm every delta requirement is in its main spec (all 23 were checked present on 2026-12-14 at `81318ef9`); `openspec archive <id> --yes --skip-specs`; one commit per change. `round-39-leftovers` itself is archived in round 41 after its QA.

- [x] 4.1 `audit2-hook-inspect` (audit 4, 5, 11, 16, 17; `8df32736` to `32d5db02`; review: approve, 4 findings, none actionable). Archived in `782a9c21`.
- [x] 4.2 `audit2-hook-values` (audit 2, 3, 8, 15; `c5954a90` to `9055c117`; review: approve, 3 findings, none actionable; defect 2 fixed in group 1 of this change). Archived in `ef660510`.
- [x] 4.3 `audit2-editing` (audit 1, 10, 19, 20; `34a85206` to `78891f08`; review: approve, 2 findings, none actionable). Archived in `d1b1db1a`.
- [x] 4.4 `audit2-panel` (audit 6, 9, 12, 18; `9c20d3b7` to `988fb700`; review: approve, 2 findings, none actionable; defect 1 fixed in group 2 of this change). Archived in `601cae8b`.
- [x] 4.5 `audit2-source-maps` (audit 7, 13, 14; `978d6682` to `09993c53`; review: changes, 1 should-fix finding (jspm_packages frames) fixed in `b9fa69c9`). Archived in `5c61ec70`.
- [x] 4.6 `openspec validate --all --strict` after the archives. 49/49 passed.
