# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never touch ports 4180/4181).

## 1. Shortcuts table

- [ ] 1.1 `tests/shortcuts.spec.ts`: every `SHORTCUTS` entry's keys and action appear in `shortcuts.adoc`; no duplicate keys within one area. Implement `src/shared/shortcuts.ts` from the current `shortcuts.adoc` plus Alt+Shift+O and `?`.

## 2. Settings page

- [ ] 2.1 Rename `settings-popover` to `settings-page` (keep the field id exports); unit tests for the region, heading, Back label, fieldset order, Timeline fieldset only in the panel, shortcuts tables, About link. Register in both `main.ts` files.
- [ ] 2.2 Shell tests: gear toggles `settingsOpen` and `aria-expanded`; tab panels use `show.bind` (state survives: compare ids and attributes, never DOM elements); focus to heading / field on open and to the gear on close; Escape, Back; announcements; `?` rules; polling tabs paused while open. Implement in `devtools-shell.ts`, `panel-app.html`, `sidebar-app.html`.
- [ ] 2.3 CSS in `sidebar-app.css`: full-height page, two columns from 640 px container width, one column below, light and dark tokens.

## 3. E2E, docs, build

- [ ] 3.1 Update the e2e settings specs (panel and pane): open by gear, change Highlight on hover, Escape returns to the same selected component; "Change buffer size" focuses the field; `?` opens Keyboard shortcuts.
- [ ] 3.2 Sync `openspec/specs/devtools-settings`; user guide Settings and Keyboard shortcuts; Antora `settings.adoc`, `shortcuts.adoc`; screenshots via `e2e/docs/screenshots.spec.ts` (Settings page, wide and narrow); backlog round-7 #2 marked done.
- [ ] 3.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
