# Tasks

Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Never edit, revert or commit `e2e/fixtures/aurelia-app/package.json`. Commit each finished task.

## 1. Remove the fit (R52-1)

- [ ] 1.1 Design D1 in `src/sidebar/components/split-pane.ts` and `split-pane.html`; remove `fit-start.bind` from `src/panel/tabs/services-tab.html`; grep `fitStart`, `fit-start`, `fitPx`, `measureStart`, `splitEl`, `startEl` across `src`, `tests` and `e2e` until nothing is left.
- [ ] 1.2 Delete the `split-pane fit-start (rendered)` describe block in `tests/split-pane.spec.ts`; the remaining split-pane tests (stored ratio, keyboard, stacked default 40 %) pass unchanged.
- [ ] 1.3 Delete the `treeFit` poll in `e2e/tests/aurelia1-devtools.spec.ts` "Services shows the v1 registrations…"; the test passes three times (`--repeat-each=3`), and `services-edit-devtools` stays green.

## 2. Docs

- [ ] 2.1 Drop the "as tall as its rows" sentence from `docs/user-guide.md` (Services) and `docs/antora/modules/ROOT/pages/services.adoc`; regenerate `services.png` and check by eye that the stacked tree shows its rows at the default share without a cut row.

## 3. Check

- [ ] 3.1 `bun x openspec validate round-52-defects --strict`; `bun test tests/split-pane.spec.ts`; `bun run lint`.
