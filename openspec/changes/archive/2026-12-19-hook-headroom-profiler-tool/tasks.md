# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). The 249,800 bar is never raised; the pre-hook stays at 3,714; no dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome and the starting bytes in Results.

## 2. Hook headroom (no behaviour change)

- [x] 2.1 D1 `src/hook/natives.ts` with `isArray`; replace `Array.isArray` in hook modules (not `subscribe-recorder.ts`); hook unit tests green; measure and commit with the bytes.
- [x] 2.2 D1 `protoOf` and `ownDesc`; same checks; commit with the bytes.
- [x] 2.3 D1 `keysOf`, then `defineProp` and `entriesOf` while they pay; commit each with the bytes. Skipped under D3: the profiler already fits.
- [x] 2.4 D2 compact overlay and update-flash CSS; commit with the bytes. Skipped under D3: the profiler already fits.
- [x] 2.5 Results: bytes before and after each cut, total freed (target at least 1,100), pre-hook and `hook-plugins.js` unchanged or smaller.

## 3. Profiler tool (only under the D4 stop rule)

- [x] 3.1 Unit first ("Agent start and stop", "Panel recording left alone"), then `aurelia_profiler` in `agent-tools.ts`.
- [x] 3.2 Measure: at or under 249,550 keep it; else remove it and record the numbers in the backlog "Round 70" and the roadmap, and skip 3.3-3.4. Kept: `hook.js` 248,701 (+741), 1,099 under the bar.
- [x] 3.3 e2e "Profiler from an agent in Chrome" in the agent tools spec (written, not run).
- [x] 3.4 `docs/user-guide.md` agent tools list and the Antora agent tools page.

## 4. Check

- [x] 4.1 `bun run lint`, `bun x openspec validate hook-headroom-profiler-tool --strict`, `bun run build`; record the three byte sizes. `hook.js` 248,701, `hook-plugins.js` 14,632, pre-hook 3,714.
- [x] 4.2 QA: e2e on both fixtures (agent tools and hook-size included), HOOK_MEASURE against round 69 within noise.
- [x] 4.3 The user's manual check with chrome-devtools-mcp: profiler start, stop, and stop leaving a panel recording alone. **Closed 2026-12-24.** Not checked by hand. Browser tests call the tools directly, never through chrome-devtools-mcp; moved to the manual checks in docs/team/roadmap.md.
