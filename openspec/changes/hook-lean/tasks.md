# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `hook.js` must shrink (goal at least -400 bytes from 254,731); `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each merge on its own with its byte delta in the body. No UI text, selector or hook API change.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; bytes and unit counts in the first commit body.

## 2. Build

- [ ] 2.1 Hook method-name pin (D5); passes at HEAD.
- [ ] 2.2 `component-info.ts` row builder and instructions row (D1).
- [ ] 2.3 `di-snapshot.ts` inject read (D2).
- [ ] 2.4 `profiler.ts` Aurelia 1 span wrapper, only if D3 holds.
- [ ] 2.5 `memory.ts` counter scaffold, only if bytes drop (D4).
- [ ] 2.6 Record the final `hook.js` bytes in `docs/team/backlog.md` "Round 80".

## 3. QA

- [ ] 3.1 QA: unit, lint, build; full Playwright suite; HOOK_MEASURE on both fixtures, interleaved against `2f81fe22`'s `dist/` (install, heap, tree reads, 500 clicks, many=5000); the three byte sizes.
