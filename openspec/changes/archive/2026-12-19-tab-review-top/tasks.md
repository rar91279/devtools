# Tasks

Rules for every task:
- TDD: write the failing test first.
- Developers run only the touched unit spec files, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright, e2e or the docs screenshot run; QA runs them.
- Never set `HEADED`. Never start, stop or reuse the user servers on 5173, 4180, 4181, 4190 and 4191.
- No dependency, permission, manifest or pre-hook change. Hook change only in task 4.2, within +60 bytes; report the bytes.
- Never edit, stage or commit `e2e/fixtures/aurelia-app/package.json`. No git worktrees.
- Commit each finished task with `git commit -- <paths>`.
- First do the design "Verify first" steps and record the results under "Verified" in design.md.

## 1. Overview (1, 3.2, 3.4, 3.5)

- [x] 1.1 Verify first 1, 2 and 7.
- [x] 1.2 D1: failing unit tests (spec "One section per app" Versions differ and the rewritten headers; "Links from the overview" Show root on the counts text, Errors filter, plugin links); then `overview-tab.*` and the shell entry point that opens Components with a search.
- [x] 1.3 e2e text: `overview-devtools.spec.ts` (no "Show root", no version on one-version pages, `has:errors` after the errors link).

## 2. Components (4, 3.9, 3.10, 3.13)

- [x] 2.1 Verify first 3.
- [x] 2.2 D2: failing unit tests (Clear counts in place: Tracking off, Aurelia 1; Expand all and Collapse all on one button); then `components-tab.*`.
- [x] 2.3 D3: failing unit tests (Console line in the panel; No match; Tree indent); then the inspector header flag, `noMatchText`, `tree-view.html`.
- [x] 2.4 e2e text: `panel-components*.spec.ts`, `tree-settings-devtools.spec.ts`, `console-references` e2e, and any indent check found in verify first 7.

## 3. Inspector (3.14-3.17, 3.19-3.23)

- [x] 3.1 Verify first 4 and 5 (record the 3.17 result; build a fix only if the owner is wrong, with its failing test first).
- [x] 3.2 D4: failing unit tests (Chain groups Nothing reacts; Hop mode only when it differs; Repeat context order; Section count slots; Watch state Very narrow container; Default binding mode label hidden; Read-only Sources pane; Inspector section order title); then `inspector-view.*`, `sources-app.html` and the styles (tokens only).
- [x] 3.3 e2e text: `inspector-*.spec.ts`, `reactivity*` e2e, `sources-*.spec.ts`, `property-watch*` e2e.

## 4. Getter-only Computed values (14)

- [x] 4.1 Verify first 6; record `build/hook.js` bytes on HEAD.
- [x] 4.2 D5: failing unit tests in the hook spec (eager getter-only read, non-eager pending) and the inspector spec (Observed getter, Unobserved getter); then `component-extras.ts` and `inspector-view.html`; record the bytes (at or under +60).

## 5. Store (3, 3.60)

- [x] 5.1 D6: failing unit tests (Action payload under Changes; State changes per action bare count; Current row No time travel and After a jump back); then `store-tab.*`.
- [x] 5.2 e2e text: `store-*.spec.ts` that read "N changes", the section order or the "current" label.

## 6. Docs and check

- [x] 6.1 `docs/user-guide.md` and Antora `overview.adoc`, `components.adoc`, `store.adoc`, `sources.adoc` text. Screenshots: QA.
- [x] 6.2 `bun run lint`, `bun x openspec validate tab-review-top --strict`, the touched unit specs, `bun run build`; report `build/hook.js` bytes against 249,800.
- [x] 6.3 Manual checklist for the user (roadmap "Next: round 66"). **Closed 2026-12-24.** Overruled: the checklist of round 66 is gone, and later rounds changed the same tabs.
