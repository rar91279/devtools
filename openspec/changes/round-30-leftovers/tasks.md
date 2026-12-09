# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times for (b), (c) and (f). Run `tests/spacing.spec.ts` and `tests/styles.spec.ts` if CSS changes.

## 1. keepNames (f), first

- [ ] 1.1 Grep `src/hook` for `.name` and `toString()` reads; list each in `design.md` Findings with what it reads (page, Aurelia or hook-own).
- [ ] 1.2 Baseline on `8cc1a3a6`: `hook.js` bytes, install time, page heap after install, recording cost idle, Timeline, Profiler, both fixtures; numbers in `design.md` Results.
- [ ] 1.3 Lower the bar in `tests/hook-build.spec.ts` to the expected size first (fails on the current build), then drop `keepNames` in `vite.config.mjs` (D6), rebuild, set the bar to the measured size plus 10%.
- [ ] 1.4 Full hook e2e groups on the new build (`aurelia1-hook`, the v2 hook specs, Reload and profile on both fixtures, leak check, Open in Sources for a hook-recorded stack); Aurelia 1 specs three times.
- [ ] 1.5 Re-measure 1.2; numbers here and in `design.md`. Release-packaging spec and `architecture.md` §3.2 line.

## 2. More actions (a)

- [ ] 2.1 Failing unit test "Same component re-read" and "Another component".
- [ ] 2.2 `componentChanged` closes the menu only on a new key (D1).
- [ ] 2.3 E2E: drop the reopen retry in the Elements pane More actions test; 12 of 12 runs.

## 3. Registered-name mark (b)

- [ ] 3.1 Failing unit test "Match only on the registered name" (row parts) and a rendered check of the `<mark>` inside the badge.
- [ ] 3.2 `TreeRow.badgeMatch` and the badge template (D2).
- [ ] 3.3 E2E v1 fixture: Find `user-card` marks it on the `person-card (user-card)` row; three times.

## 4. Star key (c)

- [ ] 4.1 Failing unit tests "Star on a written tag" and "Stored plain star".
- [ ] 4.2 `starKeyOf` in `badgesOf`, `selectedStarred`, `toggleStar`, the announcement and the star title (D3).
- [ ] 4.3 E2E v1 fixture: star `person-card`, a plain `user-card` row stays unstarred; three times.

## 5. Store picker (d)

- [ ] 5.1 Failing unit tests "Second store kept" and "Store gone after reload".
- [ ] 5.2 `wantedStore` in `onPageNavigated`, `selectStore`, `refresh` and `apply` (D4).
- [ ] 5.3 E2E v2 fixture: Keep on reload on the second store, reload, the picker shows it and the kept rows show above the divider.

## 6. Docs and close

- [ ] 6.1 `store.adoc:7` alt text (D5); guide lines for (b), (c), (d) where the guide describes Find, stars and Keep on reload.
- [ ] 6.2 `openspec validate round-30-leftovers --strict`.
- [ ] 6.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 6.4 `bun run build` so `dist/` is current.
