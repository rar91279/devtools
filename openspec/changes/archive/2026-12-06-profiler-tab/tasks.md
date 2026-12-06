# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>`.

## 1. Contract and recorder (hook)

- [x] 1.1 Add the `profiler-tab` block to `src/shared/types.ts` and the row to `docs/team/architecture.md` §4.1 (already planned in §12). `bun run lint`.
- [x] 1.2 `tests/hook-profiler.spec.ts` with fake clock and fake `raf`: start/stop, unsupported on v1, `not recording`, frames (D3, incl. the 100 ms fallback), caps (D4), devtools-closed. Implement `src/hook/profiler.ts`.
- [x] 1.3 `tests/hook-timeline.spec.ts`: the lifecycle wrapper reports spans with `parentId` when only the profiler is on; nested child inside parent; rejection passes through; 1,000 calls with everything off never read the profiler clock. Extend the gate in `src/hook/timeline.ts`.
- [x] 1.4 `tests/hook-updates.spec.ts`: `updateTarget` while profiling adds count and time to the owner at stop; no timing while off. Extend `src/hook/updates.ts`; expose the methods in `src/hook/install.ts`.

## 2. Pure helpers

- [x] 2.1 `tests/profile.spec.ts`: `selfTime` with overlapping children, `rankFrame` order (spec "Order"), `layoutFlame` depths, widths and the "<n> small spans" merge, a 20,000-span profile laid out under the time bound. Implement `src/shared/profile.ts`.

## 3. Tab

- [x] 3.1 `tests/profiler-tab.spec.ts` (fixture with a fake debug host): every state text, Record/Stop and Ctrl+E scoping, status poll only while visible and recording, longest frame selected, frame strip keyboard, flame graph roving keyboard and Enter, ranked order, detail line, "Show in Components" and its disabled title, Clear. Implement `src/panel/tabs/profiler-tab.ts|html|css`; debug host methods in `sidebar-debug-host.ts`.
- [x] 3.2 Register the tab in `panel-app.ts` and `src/panel/main.ts`; update `tests/panel-app.spec.ts` and the tab-list e2e assertions to seven tabs.

## 4. E2E, docs, build

- [x] 4.1 `e2e/tests/profiler.spec.ts` (bridged panel): Record, two increments, Stop, a `counter` bar, Ranked view, Show in Components; v1 fixture shows "Not supported in this version".
- [x] 4.2 Sync `openspec/specs` (`profiler-recording`, `profiler-tab-ui`, `devtools-panel`); user guide section "Profiler" and new Antora page `profiler.adoc` (nav entry), with a screenshot added to `e2e/docs/screenshots.spec.ts`; Known limitations: wall time includes awaited work, Aurelia 1 not supported.
- [x] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.

## 5. Awaited time (user decision 2026-12-04)

- [x] 5.1 Unit first: the hook span carries `awaited` (promise returned to settled); self time stops where the awaiting starts; Ranked sums awaited apart from its time.
- [x] 5.2 Flame bars end in a dashed awaited segment, the detail lines add "awaited <ms> ms", Ranked has a header row and an Awaited column.
- [x] 5.3 E2E with the fixture's `?slow` toggled panel; specs, user guide, Antora pages and the profiler screenshot updated.
