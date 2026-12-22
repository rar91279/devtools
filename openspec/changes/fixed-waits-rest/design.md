## Context

HEAD `c494507b`. `grep -rc waitForTimeout e2e/tests e2e/helpers`: 69 calls in 36 files, none in `e2e/helpers`. The highest counts: `update-highlighting-devtools` 4, `reload-and-record-devtools` 4, `profiler-hook` 4, `profiler-devtools` 4, `panel` 4, `console-references-devtools` 4 (left over by round 87 as "nothing happens" waits), `update-highlighting` 3, `performance-track-devtools` 3, `detection` 3. 7 of the 69 have a comment on the line before. `e2e/docs/screenshots.spec.ts` has 60 more.

The pattern from round 87 (`openspec/changes/archive/2026-12-22-fixed-waits-sweep/design.md`): wait for the read that follows (`expect.poll(() => hookCall(...))`, a locator assertion with its own timeout); a negative check ("no second row", "no flash") keeps a short fixed wait with a comment.

## Verify first

1. List every call with its file, line and the next read (a scratch table in this design's Results), and classify each: (a) waits for a state that is then read: replace; (b) checks that nothing happens: keep with a comment; (c) paces a user action (typing, a drag, a frame of the overlay): replace with the condition the action needs, or keep with a comment if the page offers none.
2. Grep `e2e/helpers/devtools-cdp.ts` for a helper that already waits for that state (`openPanelReady`, `waitForHook`, the panel ready wait) before writing a new one.
3. Leave the timing-measurement specs' own measurement windows alone (`reliability-measure-devtools`, `stream-measure-devtools`, `soak`, `tree-stress-devtools`): a wait that is the measured idle time is (b).

## Decisions

**D1 One commit per few files**, grouped by area (profiler, highlighting, panel and detection, the rest), so QA can point at one if a test turns flaky.

**D2 No timeout raised as the fix.** A condition wait uses the default expect timeout unless the existing test already used a longer one.

**D3 Count in the Results.** The design's Results give the count before and after; the target is 0 unexplained waits under `e2e/tests` (every left call has a comment).

## Copy

None.

## Risks

- A condition that is true before the action takes effect (a stale value) makes the test pass too early: each replaced wait reads a value that changes because of the action, or first waits for the old value to go.
