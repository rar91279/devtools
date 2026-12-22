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

## Results

Before: 69 `waitForTimeout` calls in 36 files under `e2e/tests`, 7 with a comment. After: 36 calls in 24 files, every one with a comment on the line before; 33 replaced. `tests/devex.spec.ts` "explains every fixed wait under e2e/tests with a comment on the line before" failed with 64 entries first and passes now. `bun run lint` (type-checks `e2e/`) is clean. No Playwright run (QA, task 3.1).

Verify 2: no helper in `e2e/helpers/devtools-cdp.ts` waits for a closed Profiler activity or a drawn overlay frame. The specs use what the page offers: the hook's `getProfilingStatus().activities` (as `aurelia1-devtools.spec.ts` already did), the message log's `recording`, DOM locators, and two `requestAnimationFrame` callbacks (the hook draws update boxes in the page's next frame; the panel has rendered by then).

| File | Calls | Class | Now |
|---|---|---|---|
| profiler-devtools | 4 | (a) before Stop | `record()` polls the hook's activity count after the action |
| profiler-hook | 4 | (a) x3, (b) x1 | home page gone; `p.user-name` already read; slow panel content; the 300 ms pending time is measured (asserted > 200 ms), kept |
| profiler-own-update-time | 1 | (a) | the 1,000 rows already read; removed |
| performance-track-devtools | 3 | (a) x1, (b) x2 | Router entry polled; the two "track off writes nothing" kept |
| reload-and-record-devtools | 4 | (a) | `p.home-page` visible after the reload |
| agent-tools-devtools, router-devtools, messaging-owner-and-causes-devtools | 1 each | (a) | hook activity count before Stop |
| update-highlighting-devtools | 4 | (a)/(c) | retry while an earlier box shows, then the next frame |
| update-highlighting | 3 | (a) x1, (b) x2 | boxes polled away; the "no flash" checks wait for the next frame |
| aurelia1-devtools | 2 | (b) | retry while an earlier box shows, then the next frame |
| panel-highlight | 1 | (b) | kept |
| panel | 4 | (c) x2, (b) x2 | next frame after the snapshot; no auto reload and the queued announcement kept |
| detection | 3 | (a) x1, (b) x2 | `$au` polled; about:blank and grey popup kept |
| content-script | 2 | (a) | `$aurelia` polled; detection before the error check |
| components | 1 | (a) | `toHaveCount(3)` |
| app-switcher-devtools | 1 | (c) | next frame |
| messaging-devtools | 1 | (a) | message log recording again |
| console-references-devtools | 4 | (b) | kept (commented in round 87) |
| plugins-devtools | 2 | (b) | kept (commented in round 87) |
| hook-live-state, property-watch, property-watch-devtools, reactivity, reactivity-devtools, store, live-map-set-devtools, inspector-devtools, services-edit-devtools, messaging-panel, watch-nested-paths-devtools, watched-changes-timeline-devtools, tree-stress-devtools (1 of 2) | 17 | (b) | kept with a comment |
| reliability-measure-devtools, stream-measure-devtools, soak, tree-stress-devtools (1 of 2) | 5 | measured window | kept with a comment |

Archive with `--skip-specs`: the requirement is already synced into `openspec/specs/e2e-test-servers/spec.md`.
