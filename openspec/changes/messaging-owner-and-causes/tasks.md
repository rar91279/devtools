# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright (QA does, once). No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1 and 2; outcome in Results.

## 2. Received by owner

- [ ] 2.1 Unit first (the message-bus-inspection scenarios), then D1 in `subscribe-recorder.ts`, `message-log.ts`, `timeline.ts`, `install.ts`, `types.ts`.
- [ ] 2.2 `bun run build`: `build/hook.js` bytes in Results; D6 stop line checked.
- [ ] 2.3 Unit first (the messaging-tab scenarios), then D2 in `messaging-tab.ts|html`.
- [ ] 2.4 E2E "Received by owner in Chrome" on both fixtures (written, not run).

## 3. Update causes, part 2

- [ ] 3.1 Unit first (profiler-recording and performance-track scenarios), then D3 and D4 in `profiler.ts`, `timeline.ts`, `install.ts`, `types.ts`.
- [ ] 3.2 `bun run build`: `build/hook.js` bytes in Results; D6 stop line checked.
- [ ] 3.3 Unit first (profiler-tab-ui scenarios), then D5 in `profiler-tab.ts|html`.
- [ ] 3.4 E2E "Activity cause in Chrome" on both fixtures (written, not run).

## 4. Docs and check

- [ ] 4.1 `docs/user-guide.md` (Messaging Received by, Profiler, Performance track), the matching Antora pages; backlog: round 66 row "Received by names the owner" and Post-RC1 "Update causes, part 2" marked built, `tree-changed` and the per-binding carry left with their reasons.
- [ ] 4.2 `bun run lint`, `bun x openspec validate messaging-owner-and-causes --strict`, `bun run build`.
