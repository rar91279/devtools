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

- [ ] 3.1 QA: unit, lint, build; agent-tools:229, profiler:380 (headed, once, on the user's request; record the heights named in design F6 if it fails), sources-pane:146, child-event-aggregators:50, services-edit and two-apps with `SLOW=4 --repeat-each=3`; HOOK_MEASURE A/B; bytes.
