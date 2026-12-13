# Tasks

TDD: the failing unit test first in each group. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse-based picks. Never assert DOM elements with `toBe`/`toEqual`: compare ids and attributes. No hook code; pre-hook, `manifest.json` and `package.json` unchanged. Never a git worktree. Commit each finished group.

## 1. Components tab selection (audit 2)

- [x] 1.1 Failing unit tests: Elements pick after a tree choice; custom-attribute row after a tree choice; reload with nothing restored.
- [x] 1.2 Clear `selectedId` (D1); 1.1 passes.
- [x] 1.3 Targeted e2e: the Components selection and navigation-recovery specs on both fixtures (Aurelia 1 first).

## 2. Store missing count and notes (audit 8)

- [x] 2.1 Failing unit tests: consecutive indices with stream drops show no note; trim drops old notes.
- [x] 2.2 D2; 2.1 passes.

## 3. Sources pane (audit 9)

- [x] 3.1 Failing unit test: reload clears the pane.
- [x] 3.2 D3; 3.1 passes. Targeted e2e: the Sources pane spec.

## 4. Close

- [x] 4.1 `openspec validate audit-panel-state --strict` and `openspec validate --all --strict`.
- [x] 4.2 Senior Engineer code-quality review; fix should-fix findings. Changes, 2 findings fixed: re-pick after a tree choice and reload clears the shell selection (`e3f4525f`, `616d4e85`, `7983daf5`).
- [x] 4.3 `bun run build`.
