# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-4; outcome in the first commit body.

## 2. Specs

- [ ] 2.1 Add MODIFIED deltas for the requirements that conflict: `profiler-tab-ui` "Selected row details under the waterfall" and "Group by component"; the Router History list requirement in `panel-router-tab`; the creation kinds requirement in `memory-tab`; the Resources keyboard requirement if one exists. `openspec validate ux-keyboard-and-roles --strict`.

## 3. Build (unit first, then code)

- [ ] 3.1 1.7 Resources Enter/Esc (D1).
- [ ] 3.2 1.8 Router History listbox (D2); Inspector binding and controller row heads as buttons (D3).
- [ ] 3.3 1.9 Memory creation kinds as a segmented group; Profiler Group by component as a toolbar toggle, its row removed (D4).
- [ ] 3.4 1.10 Profiler detail header and N3 (D5).
- [ ] 3.5 e2e (written, not run): History by `option` role, Group by component by button role, Profiler detail without the "Selected row" heading text; docs lines in `docs/user-guide.md` and Antora.

## 4. QA

- [ ] 4.1 QA: unit, lint, build; full Playwright suite; keyboard walk of Resources and Router History; screen reader names spot check (accessibility tree in the e2e).
