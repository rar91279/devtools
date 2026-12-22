# Tasks

TDD. Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. Hook at most +150 bytes; give the bytes in each hook commit body. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-6. Put the outcome in the first commit body.

## 2. Build

- [x] 2.1 F1 hook calls wait for a pending install (unit: a call during the install resolves after it; no global answers at once).
- [x] 2.2 F2 Services poll inside `withinTimeout` (unit: a call that never resolves does not block the next poll).
- [x] 2.3 F3 child aggregator fresh read on a miss (unit as in Verify 3). child-event-aggregators:50 unchanged.
- [x] 2.4 F4 Sources pane read on show while paused (unit). sources-pane:146 waits for the pause before it shows the pane.
- [x] 2.5 F5 `timeline-config` event and the Timeline tab follow (unit in the hook and the tab). agent-tools:229 then needs no longer limit.
- [x] 2.6 F6 split pane: no product change (design F6); the measured-size step (a5f1b5e3) is reverted. profiler:380 measures as before.

## 3. QA

- [x] 3.1 QA: unit, lint, build; agent-tools:229, profiler:380 (headed, once, on the user's request; record the heights named in design F6 if it fails), sources-pane:146, child-event-aggregators:50, services-edit and two-apps with `SLOW=4 --repeat-each=3`; HOOK_MEASURE A/B; bytes. Round 86 QA 2026-12-22: profiler:380 FAILED headed (55 and 54 px against 48). Heights: before .split-start 60, listbox 60, --split-start 60px, aria-valuenow 11 (11 % of 603 is 66, so the measured size was about 559 while the box was 603); after each ArrowDown 82, 98, 114 (first step +22, then +16). Cause: the first step converts a px start into a ratio against a stale measured size, so F6 was a real product defect and the revert in 8a2440a4 does not hold. child-event-aggregators:50/:90 failed under SLOW at a test cause (sub-tab set before detection), fixed in 6c9a96f9; HOOK_MEASURE within noise. Round 87 planning: carried to `round-86-followups`; round 87 QA ticks this task when that change's 3.1 passes. Round 87 QA 2026-12-22: passed with round-86-followups 3.1 (profiler:380 headed and SLOW=4; agent-tools, sources-pane, child-event-aggregators, services-edit and two-apps pass headless, HEADED=1 and SLOW=4; HOOK_MEASURE A/B against 55451711 within noise).
