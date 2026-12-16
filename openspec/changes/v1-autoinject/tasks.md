# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed. Builds first in round 54. Commit each finished task.

## 1. Fixture and measurement

- [ ] 1.1 Rewrite `e2e/fixtures/aurelia1-app/src/components/profile-card.js` in tsc output shape (design D3), rebuild the v1 fixture, and measure D1 in the page on a spare port: `ProfileCard.inject` before the card is shown, then `getEnhancedDISnapshot` for `profile-card`. Record both in design Results, and whether `@autoinject` is already listed with no hook change.
- [ ] 1.2 Run `profiler-devtools` and `profiler-own-update-time` on the v1 fixture; both stay green.

## 2. Metadata fallback

- [ ] 2.1 Failing unit tests (delta scenarios "Metadata only", "Autoinject with a parameter decorator", "Inherited autoinject", "No metadata API") next to the existing v1 dependency tests.
- [ ] 2.2 Design D2 in `v1InjectKeys` (`src/hook/v1.ts`), plus any fix 1.1 names; 2.1 passes; the existing v1 DI unit tests stay green.
- [ ] 2.3 E2e "Autoinject on the fixture" in `e2e/tests/aurelia1-devtools.spec.ts`.

## 3. Docs and check

- [ ] 3.1 User guide (Dependency injection row) and `docs/antora/modules/ROOT/pages/components.adoc`: on Aurelia 1 the list also covers `@autoinject`, parameter decorators and classes that only have `design:paramtypes` metadata; it shows what Aurelia will inject, so a build without decorator metadata shows none.
- [ ] 3.2 Fill design Results (`build/hook.js` size before and after); manual checklist lines for the user; `bun x openspec validate v1-autoinject --strict`.
