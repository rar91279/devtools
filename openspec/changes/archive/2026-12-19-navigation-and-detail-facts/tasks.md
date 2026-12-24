# Tasks

Rules for every task:
- TDD: write the failing test first.
- Developers run only the touched unit spec files, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright, e2e or the docs screenshot run; QA runs them.
- Never set `HEADED`. Never start, stop or reuse the user servers on 5173, 4180, 4181, 4190 and 4191.
- No dependency, permission, manifest, hook or pre-hook change. `build/hook.js` stays at its HEAD size.
- Never edit, stage or commit `e2e/fixtures/aurelia-app/package.json`. No git worktrees.
- Commit each finished task with `git commit -- <paths>`.
- First do the design "Verify first" steps and record the results under "Verified" in design.md.

## 1. Timeline: one row per navigation (Q4)

- [x] 1.1 Verify first 1, 2, 4 and 6.
- [x] 1.2 D1: failing unit tests (spec "One row per navigation": Fold, Running, Start missing; "Folded navigation keeps its causes"); then the fold in the one ingest path, the end-id map in the cause lookup, the "…" title while running. Re-check "No duplicate rows after navigations" Three router navigations (if its rows hold navigation pairs, the counts change; update the unit test to the folded count).
- [x] 1.3 e2e text (QA runs it): `timeline.spec.ts` (three "Navigated to" rows), the Aurelia 1 Two links and Back cases, the Reload and record CDP case, `timeline-recording` Aurelia 1 trigger fixture case.

## 2. Router history: one row per navigation (finding 15)

- [x] 2.1 Verify first 3.
- [x] 2.2 D2: move `TRIGGER_WORDS` to `src/shared/`; failing unit tests (spec "Navigation history": Start and end rows, Error row, Page load first, In-app redirect, Running navigation; `table-columns` "List columns" Router history width); then the keyed `HistoryItem`, the Details text, columns `time`, `path`, `extra`, and `showNavigation`.
- [x] 2.3 e2e text: `router-devtools.spec.ts`, `router-tab.spec.ts` and the list-columns spec (no Kind or Id column, Details words).

## 3. Detail facts without repeats (findings 5, 6, 8, 3.27, 3.28)

- [x] 3.1 D3 Timeline: failing unit tests (Click row detail without Type, name or time; Message row without repeats); then `eventFacts`.
- [x] 3.2 D4 Services: failing unit tests (Plain facts, Names already in view, Created "no", Detail header state text); then `registrationFacts`, `.services-spread` muted, `duplicateNotices`, the Created cell and the header text; tokens only (`bun test tests/spacing.spec.ts`).
- [x] 3.3 D5 Router: failing unit test (No repeated route facts); then `routeFacts`.
- [x] 3.4 e2e text: `services.spec.ts` and `aurelia1-devtools.spec.ts` where they read the Registration facts or the spread colour.

## 4. Stacks and the docs link (3.37, 3.38)

- [x] 4.1 Verify first 5.
- [x] 4.2 D6: failing unit test (Framework frames folded) in the stack-trace spec; then the fold in the shared stack trace (keyboard: the button is in the tab order, Enter and Space toggle).
- [x] 4.3 D7: failing unit test (Docs link first); then the action row order and label.

## 5. Docs and check

- [x] 5.1 `docs/user-guide.md` and Antora `timeline.adoc`, `router.adoc`, `services.adoc`: one row per navigation, the Router history Details, the facts lists, the framework frames row, the docs link. Screenshots: QA.
- [x] 5.2 `bun run lint`, `bun x openspec validate navigation-and-detail-facts --strict`, the touched unit specs, `bun run build`; `build/hook.js` unchanged.
- [x] 5.3 Manual checklist for the user (roadmap "Next: round 66"). **Closed 2026-12-24.** Overruled: the checklist of round 66 is gone, and later rounds changed the same details.
