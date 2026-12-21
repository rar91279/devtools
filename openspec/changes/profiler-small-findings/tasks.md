# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old word in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-4; outcome in the first commit body.

## 2. Specs

- [ ] 2.1 Add MODIFIED deltas for the requirements that quote the old texts (`profiler-tab-ui` "Waterfall tree" scenario "loading(), 212 ms…", "Activities list", the long frames and slow interaction detail lines, "Waterfall zoom with buttons, keys and wheel", "Differences table"). `openspec validate profiler-small-findings --strict`.

## 3. Build (unit first, then code)

- [ ] 3.1 D1 hook rows name their component (2.1).
- [ ] 3.2 D2 longest frame on the activity row (2.6).
- [ ] 3.3 D3 one Longest script format with the Aurelia trigger (3.38).
- [ ] 3.4 D4 narrow zoom buttons (3.36); D5 blank Compare component (3.39).
- [ ] 3.5 e2e texts updated (written, not run); `docs/user-guide.md` and Antora Profiler page lines.

## 4. QA

- [ ] 4.1 QA: unit, lint, build; Profiler e2e on both fixtures; screenshots in the one docs run.
