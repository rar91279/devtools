# Tasks

TDD: write the failing test, the reproduction or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Reproduce and diagnose (a)

- [ ] 1.1 Reproduction: run `leak-check-devtools.spec.ts:157` `--repeat-each=20` alone with the page's CPU throttled 4x through CDP `Emulation.setCPUThrottlingRate` from the test (test-only); record the pass count on both fixtures in `design.md` Results. If it never fails, repeat in a 4-worker parallel run of the leak specs and record that.
- [ ] 1.2 On a failure take a heap snapshot from the test (CDP `HeapProfiler.takeHeapSnapshot` on the page target) and record the retainer path of each reported `UserDetail` in `design.md`; name the finding (i)-(iv) (D2).
- [ ] 1.3 If hook code will change: baseline recording cost idle and Profiler recording, both fixtures, RC1 method, against this commit.

## 2. Fix (a) by the finding

- [ ] 2.1 Failing unit test for the finding: (i) during the second trip an expansion or a root read of a held-out component answers "value gone" and does not re-create its entry; (ii) a removed host passed as `$0` is reported with the reason "selected in Elements"; (iii) the new holder is listed in `hook-weakref-sites` and goes through the guard.
- [ ] 2.2 The fix (D2); for (iv) instead: the e2e presses **Start again** once on a first result with "No reason the extension can see", and the guide's Known limitations names both versions (no product code, no unit test).
- [ ] 2.3 If the finding is not (i), replace the `leak-check` delta with the finding's requirement; `openspec validate round-32-leftovers --strict`.
- [ ] 2.4 Leak specs 20/20 under 4x throttling on both fixtures; Aurelia 1 leak specs three times.

## 3. Store picker (b)

- [ ] 3.1 Failing unit test: a fake host answers `No store named "cart"` on the first read after a reload and `ok` with `cart` on the next; the picker ends on `cart` with the kept rows shown. A second test: the store never appears, so after the retries the picker shows the default store.
- [ ] 3.2 In `store-keep-devtools`, log the hook's store list on the failing read to confirm `cart` is missing from `discover`; record the log in `design.md`.
- [ ] 3.3 Fix in `store-tab.ts` `refresh` (D3).
- [ ] 3.4 `store-keep-devtools` 20/20 alone and once in a parallel run; the Aurelia 1 Store e2e once.

## 4. Docs and close

- [ ] 4.1 Guide Memory and Known limitations, Antora `memory.adoc` and `troubleshooting.adoc`, if (a)'s finding changes what the user sees; the Store section only if (b) changes a visible word.
- [ ] 4.2 If hook code changed: re-measure 1.3 as interleaved A, B, A, B pairs the same hour; numbers in `design.md`.
- [ ] 4.3 `openspec validate round-32-leftovers --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
