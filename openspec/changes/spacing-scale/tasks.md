# Tasks

TDD order: the spacing check first (red), then the CSS pass makes it green. Every group ends with `bun test` and `bun run lint` green. E2E needs `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Tokens and check

- [ ] 1.1 `tests/spacing.spec.ts` (red on today's CSS).
- [ ] 1.2 Tokens in `tokens.css`.

## 2. CSS pass

- [ ] 2.1 Inspector and Elements pane (`sidebar-app.css`, components CSS) by the rules.
- [ ] 2.2 Panel tabs CSS (Components, Services, Router, Store, Messaging, Timeline, Profiler, Memory, Plugins, Settings).
- [ ] 2.3 Spacing check green; full e2e suite green (row-height assertions unchanged).

## 3. Screenshots, docs, build

- [ ] 3.1 E2E check of the hierarchy scenario.
- [ ] 3.2 Regenerate screenshots (`e2e/docs/screenshots.spec.ts`), update the user guide and Antora images; sync `openspec/specs/ui-theme`.
- [ ] 3.3 `bun run build`.
