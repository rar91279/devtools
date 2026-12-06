# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Page change check

- [ ] 1.1 `sidebar-debug-host` unit: `onNavigated` with unchanged `timeOrigin` calls `onInspectedUrlChanged` only; changed or unreadable calls `onInspectedPageNavigated`; pick continues on unchanged.
- [ ] 1.2 `devtools` unit: unchanged `timeOrigin` skips hook reinstall, locator and workspace root clearing.
- [ ] 1.3 `devtools-shell` unit: `onInspectedUrlChanged` runs no page listener (Timeline, Messaging, Store, Components counts kept).

## 2. Timeline guard

- [ ] 2.1 Hook unit: `getTimeline` has `timeOrigin`.
- [ ] 2.2 `timeline-tab` unit: same `timeOrigin` never lowers `lastSeq` (7 rows, "Navigation 7"); a new `timeOrigin` re-reads from 0 once.

## 3. Navigation rows

- [ ] 3.1 Hook unit: titles for start, end, redirect, cancel, error (D3 exactly); `componentId`/`componentName`/`detail.components` on end; v1 equivalent.
- [ ] 3.2 `timeline-tab` unit: Event section labels and trigger words (D5); Component column link on "Navigated to".

## 4. E2E, docs, build

- [ ] 4.1 E2E (real DevTools, v2): record on `/old-users`, click About, User 1, Home: 1 page load row, 3 pairs, "Navigated to /users/1" with `user-detail`; Messaging keeps its log across a link click. Update existing e2e that matched `navigation-end`.
- [ ] 4.2 Sync `openspec/specs/devtools-panel`, `timeline-tab-ui`, `timeline-recording`; user guide Timeline; Antora `timeline.adoc`.
- [ ] 4.3 `bun run build`; ask the user to confirm in Chrome 158.
