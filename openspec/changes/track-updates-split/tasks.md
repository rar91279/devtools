# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Runs after `v1-services-timeline-fixes`. Commit each finished task.

## 1. Turn on and the notice (item 2)

- [x] 1.1 Failing e2e in `update-highlighting-devtools.spec.ts`: "Turn on shows the result" in the panel, the Elements pane and the Sources pane (paused at a breakpoint in a component method), v2 and v1; "Aligned" (box centres from `getBoundingClientRect`, text centre from a `Range` over the text node). Record which surfaces fail today.
- [x] 1.2 Failing unit "Bound" in `tests/sources-app.spec.ts`.
- [x] 1.3 Design D1 and D2; 1.1 and 1.2 pass; `tests/inspector-view.spec.ts` "says Track updates is off and turns it on in place" stays green.

## 2. Two settings (item 3)

- [x] 2.1 Failing hook tests in `tests/hook-updates.spec.ts` ("Outline off counts", v2 and v1 owners; switching outline off removes the host).
- [x] 2.2 Failing settings and shell tests ("Default and disabled", "Synced", hint text) in `tests/settings-page.spec.ts` and the shell spec.
- [x] 2.3 Design D4 (pref, Settings row, shell call, `syncSetting`, debug host, `install.ts`, `updates.ts`); grep every `enableUpdateHighlight` caller and test; 2.1 and 2.2 pass.
- [x] 2.4 E2e "Outline off in the page" on both fixtures; `HOOK_MEASURE=1` Track updates line with outline on and off (3 runs, ranges in Results).
- [x] 2.5 Docs: user guide and Antora (`settings.adoc`, `components.adoc`) name both settings; shortcut list unchanged (Alt+U = Track updates).

## 3. Check

- [x] 3.1 Results filled; manual checklist lines (branded Chrome: Turn on in the Sources pane at a pause; outline off keeps counts); `openspec validate track-updates-split --strict`.
