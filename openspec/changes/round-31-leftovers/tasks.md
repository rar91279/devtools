# Tasks

TDD: the measurement or the failing test comes first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never create a git worktree. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Timeline recording cost A/B

- [ ] 1.1 Build the `8cc1a3a6` hook from a `git archive` export outside the repository (D1); record both `hook.js` sizes.
- [ ] 1.2 Interleaved A, B, A, B, same hour, `HOOK_MEASURE=1`: recording cost idle and Timeline recording, both fixtures; numbers in `design.md` Results; rebuild `dist/` from the tree.
- [ ] 1.3 Decide against the D2 bar and record the decision in Results. If not crossed, mark 2.1-2.4 "not needed" with the numbers.

## 2. Cheaper duration timing (only if 1.3 crosses the bar)

- [ ] 2.1 Failing unit test "One clock read per handled event": with the Timeline and the Performance track on, one handled click reads the clock once before and once after the handler; with only the track off and no row, none.
- [ ] 2.2 `eventWrapper`, `spanNavigation` and `v1-timeline.ts` per D3; the existing duration tests stay green.
- [ ] 2.3 Timeline e2e on both fixtures (`timeline-duration-devtools`, the timeline specs), Aurelia 1 specs three times.
- [ ] 2.4 Repeat 1.2 against `8cc1a3a6` and the round 32 start; numbers in Results.

## 3. Docs check

- [ ] 3.1 Compare guide, Antora and main specs for the six round 31 features (D4); list each contradiction in Results.
- [ ] 3.2 Fix each one in the doc that is wrong; Antora and guide in the same commit.

## 4. Close

- [ ] 4.1 `openspec validate round-31-leftovers --strict`.
- [ ] 4.2 Senior Engineer code-quality review (if group 2 ran); fix should-fix findings.
- [ ] 4.3 `bun run build` so `dist/` is current.
