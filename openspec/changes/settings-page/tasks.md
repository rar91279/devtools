# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never touch ports 4180/4181).

## 1. Shortcuts table

- [x] 1.1 `tests/shortcuts.spec.ts`: every `SHORTCUTS` entry's keys and action appear in `shortcuts.adoc`; no duplicate keys within one area. Implement `src/shared/shortcuts.ts` from the current `shortcuts.adoc` plus Alt+Shift+O and `?`.

## 2. Settings page

- [x] 2.1 Rename `settings-popover` to `settings-page` (keep the field id exports); unit tests for the region, heading, Back label, fieldset order, Timeline fieldset only in the panel, shortcuts tables, About link. Register in both `main.ts` files.
- [x] 2.2 Shell tests: gear toggles `settingsOpen` and `aria-expanded`; tab panels use `show.bind` (state survives: compare ids and attributes, never DOM elements); focus to heading / field on open and to the gear on close; Escape, Back; announcements; `?` rules; polling tabs paused while open. Implement in `devtools-shell.ts`, `panel-app.html`, `sidebar-app.html`.
- [x] 2.3 CSS in `sidebar-app.css`: full-height page, two columns from 640 px container width, one column below, light and dark tokens.

## 3. E2E, docs, build

- [x] 3.1 Update the e2e settings specs (panel and pane): open by gear, change Highlight on hover, Escape returns to the same selected component; "Change buffer size" focuses the field; `?` opens Keyboard shortcuts.
- [x] 3.2 Sync `openspec/specs/devtools-settings`; user guide Settings and Keyboard shortcuts; Antora `settings.adoc`, `shortcuts.adoc`; screenshots via `e2e/docs/screenshots.spec.ts` (Settings page, wide and narrow); backlog round-7 #2 marked done.
- [x] 3.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.

Notes from implementation:

- The panel tabs use the `hidden` attribute (so every tab's existing `closest('[hidden]')` shortcut gate applies) with `visibility: hidden` and the page in the same grid cell, not `show.bind`: `display: none` reset the virtual tree's scroll. The pane hides its inspector with `display: none` and restores the document scroll on close.
- Polling pauses in Services, Messaging, Plugins (`settingsOpen` in their visibility gate) and Profiler (`[hidden]`). Router and Store were never gated on the active tab; they refresh on page events and are unchanged.
- One shortcuts table per area keeps the doc wording ("Open in editor (not while typing in a text field)"); the shortcuts test compares the whole table with `shortcuts.adoc` row for row.
