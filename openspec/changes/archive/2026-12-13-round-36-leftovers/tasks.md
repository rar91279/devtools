# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse-based picks. Never assert DOM elements with `toBe`/`toEqual`. Pre-hook at most 3840 bytes (3753 today); `manifest.json` and `package.json` unchanged. Never a git worktree. Commit each finished group.

## 1. Aurelia 1 Computed bindables (defect 1)

- [x] 1.1 Reproduce: `inspector-devtools` Aurelia 1 contact test with a 3 s wait after selecting `user-card` fails (two `email` rows); log the Computed names per read.
- [x] 1.2 Name the cause (D1: H1, H2, H3 or another) in `design.md` Results.
- [x] 1.3 Failing unit test: Computed rows for a view-model with a v1 bindable accessor (`get.getObserver`) and a v2 definition bindable do not list the bindable.
- [x] 1.4 Fix in the shared scan (D2); 1.3 and 1.1 (with the wait kept) pass on both fixtures.

## 2. Reload and profile bounded wait (review point)

- [x] 2.1 Failing fake-timer unit tests in `tests/profiler-tab.spec.ts`: "New page never records" and "New page records in time".
- [x] 2.2 `RELOAD_WAIT_MS` timer in `startRecordingState`, cleared on a recording answer, `stop()` and `detaching()` (D3); 2.1 passes.

## 3. Break notice watch

- [x] 3.1 The Break and resume check also reports the failing call behind each `.notice-error` (D4).
- [x] 3.2 Run `property-watch-devtools` 10 times; record the result in Results. A product fix only with a reproduced cause, test first.

## 4. Close

- [x] 4.1 `openspec validate round-36-leftovers --strict` and `openspec validate --all --strict`.
- [x] 4.2 Senior Engineer code-quality review; fix should-fix findings. Approve, 3 findings, none actionable; no fix commit.
- [x] 4.3 `bun run build`; `dist/build/prehook.js` at most 3840 bytes.
