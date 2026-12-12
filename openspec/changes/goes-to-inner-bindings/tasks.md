# Tasks

TDD: write the failing test or the baseline first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Rebuild a changed fixture (`dist` and `dist-prod` for v2, the webpack build for v1) before e2e.

## 1. Baseline

- [x] 1.1 On the starting commit: hook install time and page heap after install (`HOOK_MEASURE=1`), and `downstream` time for the app root on `?many=1000` (median of 7), both fixtures; numbers in `design.md`.
- [x] 1.2 Find an unread `if` around an owner read in either fixture; if none, note it for 3.1. Found none usable (see design D4 build note).

## 2. Hook

- [x] 2.1 Failing unit tests: an `if` not reading `user` with an inner `${user.name}` gives the `if` node with the text hop one step under it; an unread `repeat` with no inner read gives no node; with an unread 300-row `repeat` listed before a read `if`, the `if`'s views are still visited; the Aurelia 1 `if` case.
- [x] 2.2 `hopsIn` second pass for Aurelia 2 and Aurelia 1 (D1, D2).
- [x] 2.3 Update the existing scenario test "Controller that does not read the value" to the new behaviour. No unit test held the old scenario; the main spec scenario is replaced by the delta.

## 3. e2e and docs

- [x] 3.1 If 1.2 found none: add the unread `if` to `user-card` on both fixtures; rebuild them. Done as `flow-card` behind `?flow` on both fixtures instead of `user-card` (design D4 build note).
- [x] 3.2 e2e: Data flow on that component shows the controller hop with the inner hop under it, v2 once, v1 three times.
- [x] 3.3 Guide Data flow: drop the limit sentence; Antora `components.adoc`.

## 4. Close

- [x] 4.1 Re-measure 1.1 on the last commit, interleaved with the starting build; numbers in `design.md`.
- [x] 4.2 `openspec validate goes-to-inner-bindings --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings. Ran in round 34 (roadmap round 34 status line); no actionable finding, nothing to fix; ticked at the archive.
- [x] 4.4 `bun run build` so `dist/` is current.
