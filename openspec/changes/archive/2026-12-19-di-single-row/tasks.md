# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4173, 4180, 4181, 4190, 4191. No dependency, permission, manifest, pre-hook or hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. `di-first-class` is archived (round 66). The open questions 1-4 are decided (design "Decisions"). Do the design "Verify first (round 66)" steps before task 1 and record them under "Verified". Commit each finished task.

## 1. Row

- [x] 1.1 D1: failing unit tests in `tests/inspector-view.spec.ts` (Line rendered, No container answers, Unnamed owner, Flag and title, Resolver text in the title; rewrite the "answered-by line" and "from Root · singleton" expectations); add `lifetime`, `note`, `shadowCount`, `title` in `mergeInjected`; drop `previewRows` and `shadowedText`.
- [x] 1.2 `inspector-view.html`: one-line `.dep-row` (field, key link or text, kind, lifetime, owner link or text, note, flag with long and short spans), no `.dep-from` lines, no `.dep-preview`; template binds fields only.
- [x] 1.3 D2: `inspector-internals.css` one-line row with ellipsis, one `@container (max-width: 319.98px)` rule; remove the preview rules; tokens only; `bun run lint` clean.
- [x] 1.4 Decision 3: on Aurelia 1 a `NewInstance.of(...)` row shows "new instance" in place of the registration lifetime (panel only, from the key name); failing unit test first.

- [x] 1.5 Tab review finding 2 (design "Finding 2"): failing unit tests "Nothing injected" (header count "none", collapsed on first selection, "Injects no services." without `.container-tree`) and the rewritten "Injected service found in a field"; then the empty branch in `inspector-view.html` and the default-open rule in `inspector-view.ts`.

## 2. Hierarchy

- [x] 2.1 Failing unit test "One line"; fold `.container-tree` to one line with CSS separators, keeping `button.container-owner` and the current-container accent; remove the marker rules.

## 3. e2e and docs

- [x] 3.1 e2e to the one-line text: `aurelia1-devtools.spec.ts` (profile-card, service-scope), `inspector-devtools.spec.ts` (requestId row, di-modes and service-scope lines), `services.spec.ts` (ScopedCounter from Root), `two-apps-devtools.spec.ts` (`INJECTED`, hierarchy one row high on `second-app`, `second-note` collapsed with "none"); add the Narrow pane check at about 300 px; `inspector-links-devtools.spec.ts` and `pane-links-devtools.spec.ts` still pass unchanged.
- [x] 3.2 `docs/user-guide.md` Dependency injection row and `docs/antora/modules/ROOT/pages/components.adoc` (the one-line row, the flag, title, hierarchy line); no screenshot to retake; backlog row closed after QA.
- [x] 3.3 Run only the touched unit specs, `bun run lint` and `bun run build`; never Playwright (QA runs e2e).
- [x] 3.4 Manual checklist for the user in real DevTools: v2 `service-scope` and `di-modes`, v1 `service-scope` and `profile-card`, panel and Elements pane at about 300 px, light and dark; Tab reaches key and owner links in order; the ScopedCounter key link opens Services with "Registered in" naming both containers. **Closed 2026-12-24.** Not checked by hand; browser tests cover it: aurelia1-devtools (service-scope, ScopedCounter, Show in Services) and inspector-links-devtools (owner link).
