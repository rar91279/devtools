# Tasks

TDD: the failing test, the failing repeat run or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse-based picks. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes); `manifest.json` and `package.json` unchanged. Never a git worktree. Rebuild a changed fixture before e2e.

## 1. Aurelia 1 Reload and profile (b), Aurelia 1 first

- [x] 1.1 Repeat mode (D2): `HOOK_MEASURE=1 RELOAD_REPEAT=10` runs only the Aurelia 1 Reload and profile step and logs per poll the record button, its text, `fileOnly`, detection and the profiler status, and the failing reload's index. Run it and record the failing count and the log in `design.md` Results.
- [x] 1.2 Name the cause (H1, H2, H3 or another) from 1.1 in `design.md`.
- [x] 1.3 Failing test for the cause: a unit test in `tests/profiler-tab*.spec.ts` for a product cause, or the repeat run for a test cause. Test cause: the full measure failed 1 of 4 runs with the logged state (design.md Results).
- [x] 1.4 The fix; 1.3 passes. A product fix that changes behaviour: delta spec, `skip_specs` removed, guide and Antora in the same commit group. Test fix in `toggle`; no product change, so no delta.
- [x] 1.5 The step passes `RELOAD_REPEAT=10` 10 of 10 on Aurelia 1 and the full measure 3 of 3 on Aurelia 2. If product code changed: the Aurelia 1 profiler specs three times. 10 of 10, and the full measure 5 of 5 on both fixtures. QA round 35: `RELOAD_REPEAT=10` 10 of 10, but the full `HOOK_MEASURE=1` measure failed 9 of 25 runs for a different reason (the panel mounts the Profiler tab twice around Reload and profile); carried to `round-35-leftovers`.

## 2. Plugin images (a)

- [x] 2.1 The "plugins" screenshot waits for the missing keys table (fails until the spec drives the watch): Watch missing keys, `.nav-forms`, Refresh plugin data, the `forms.nameHint` row, shot `plugins`, then Stop watching (D1).
- [x] 2.2 A "plugins dialogs" screenshot: Dialogs, `.open-dialog`, Refresh plugin data, the Close dialog select shows `0. fixture-dialog`, shot `plugins-dialogs`.
- [x] 2.3 Antora `plugins.adoc`: `plugins.png` alt text names the missing keys table; `plugins-dialogs.png` added at the Dialogs part with alt text. Run only the two screenshots (`e2e/docs/playwright.config.ts`); commit only `plugins.png` and `plugins-dialogs.png`.

## 3. Aurelia 1 Track updates watch (c)

- [x] 3.1 Build A's `dist/` from `8c266079` outside the repo (D3).
- [x] 3.2 Interleaved A, B, A, B, A, B, `HOOK_MEASURE=1`: Aurelia 1 idle and Track updates; numbers in `design.md` Results.
- [x] 3.3 Verdict against the bar. Below it: record and close the watch. Past it: profile both builds, name the cause, failing test, fix, A/B again. Below the bar (0 of 3 pairs); the watch is closed.

## 4. Sources pane selection cost (d)

- [x] 4.1 Opt-in `SELECT_MEASURE=1` e2e (D4) on both fixtures; it fails until the inspector shows the far row's name.
- [x] 4.2 Build A's `dist/` from `7d9d43a7`; interleaved A, B pairs, three runs, both fixtures; numbers in `design.md` Results.
- [x] 4.3 Verdict against the bar. Past it: cause, failing test, fix, re-measure. Below the bar (largest rise 5%); no fix.

## 5. Close

- [x] 5.1 Rebuild HEAD's `dist/` after the A/B swaps; `dist/build/prehook.js` 3753 bytes.
- [x] 5.2 `openspec validate round-34-leftovers --strict` and `openspec validate --all --strict`.
- [x] 5.3 Senior Engineer code-quality review; fix should-fix findings. One finding: the plugins dialogs screenshot tested an unawaited `count()` Promise, so a missing select would wait on `inputValue` instead of polling; fixed with `await`.
- [x] 5.4 `bun run build` so `dist/` is current.
