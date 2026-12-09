# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times when v1 code changes.

## 1. Baseline (a)

- [x] 1.1 Loop `reload-and-record-devtools.spec.ts` "Aurelia 1: records the initial route" 25 times on HEAD and 25 times against the round 28 build `r28base` (D1); both counts here. HEAD: 1 of 25 failed (then 0 of 25 and 2 of 60 with the trace log); r28base: 0 of 25.
- [x] 1.2 Log the order of `onPageNavigated`, the `catchUp` read and its answer while looping; name the losing order in `design.md`.
- [x] 1.3 Remove only the `r28base` `node_modules` junction with `rmdir` (never its contents), then the folder.

## 2. Fix (a)

- [x] 2.1 Failing unit test "Empty first read" against the Timeline tab with a fake host.
- [x] 2.2 Fix the reload path (D2); the unit test passes; a normal open still reads once.
- [x] 2.3 The e2e passes 25 of 25 on Aurelia 1 and once on Aurelia 2; Aurelia 1 specs three times. 25 of 25 twice on Aurelia 1; the whole spec file three times (18 of 18).

## 3. Test gaps (b), (c)

- [x] 3.1 Check whether rc.2 keeps inactive `switch` and `promise` views (D3); write the finding in `design.md`.
- [x] 3.2 E2E "Inactive switch case" (and the promise branch), or the recorded limit and a guide note.
- [x] 3.3 E2E "user-detail in the Elements pane" (D4).

## 4. Docs and close

- [x] 4.1 Guide and Antora only where (b) records a limit; specs in sync.
- [x] 4.2 `openspec validate round-29-leftovers --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings. Self-review by the developer (no should-fix); the round's separate Senior Engineer review still runs.
- [x] 4.4 `bun run build` so `dist/` is current.
