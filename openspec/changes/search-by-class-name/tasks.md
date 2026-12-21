# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js`, `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3 (unit and reading the fixtures; no e2e); outcome in the commit body of 2.1.

## 2. One matcher

- [x] 2.1 Unit first in `tests/text-match.spec.ts` (`nameMatcher`: `UserCard`, `userCard`, `usercard`, `user-card` find `user-card`; `find` maps the mark back over the hyphen; only hyphens matches everything; regex is not folded), then D1 in `src/sidebar/text-match.ts`.
- [x] 2.2 Unit first in `tests/tree-view.spec.ts` and `tests/components-tab.spec.ts` ("Class name finds the element", "Exclusion folds too", "Regex unchanged", the Services filter still plain), then D2 in `tree-view.ts` and `rowFilterOf`.
- [x] 2.3 Unit first in `tests/sidebar-debug-host.spec.ts` and `tests/component-search.spec.ts` ("Elements pane uses the same matcher", tag matched, 20 results in tree order, the query is no longer lower-cased by the component), then D2 in `searchComponents` and `component-search.ts`.
- [x] 2.4 e2e "Class name in Chrome" on both fixtures (Components search and the Elements pane Find component; written, not run).
- [x] 2.5 Docs: `docs/user-guide.md` (Components search, Elements pane Find component), Antora `components.adoc` and `elements-pane.adoc`: case and hyphens are ignored, `UserCard` finds `<user-card>`; the Elements pane also matches the written tag.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the Components search specs (including "Search cost stays flat" on `?many=1000`) and the Elements pane search specs on both fixtures; screenshots in QA's one run.
- [ ] 3.2 The user's manual check: type `UserCard` in Components and in the Elements pane's Find component on an app of your own: both find `<user-card>`.
