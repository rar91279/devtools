# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Components toolbar

- [x] 1.1 Components tab unit: Components only checked writes `{ templateControllers: true, attributes: true, framework: true }`, unchecked writes all false; with one flag on it renders unchecked (compare attributes, never DOM elements with `toBe`).
- [x] 1.2 Unit: Expand all marks every row expanded and makes no host call; Collapse all leaves only app roots expanded; a selection inside a collapsed parent moves to its app root; the announcements.
- [x] 1.3 Implement D1, D2.
- [x] 1.4 E2E (`tree-settings-devtools.spec.ts`): Components only on v2 removes `if`, `repeat` and `au-viewport` rows; on v1 removes `router-view`.

## 2. Show it

- [x] 2.1 Unit: with `repeat` selected and template controllers hidden, Show it clears only `templateControllers` and focuses `repeat`.
- [x] 2.2 Implement D5.

## 3. Updates section

- [x] 3.1 Inspector unit: Aurelia 2 with the setting off shows "Updates" with "Track updates is off." and "Turn on"; pressing it calls the shell toggle once; Aurelia 1 shows no section.
- [x] 3.2 Implement D3.

## 4. Record origins in place

- [x] 4.1 Store and Messaging unit: with the setting off, the exact texts and button; pressing it calls `setOriginCapture(true)`, stores the pref and shows the follow-up text; "Open Settings" is gone.
- [x] 4.2 Implement D4.
- [x] 4.3 E2E (`store-devtools.spec.ts`): with the setting off, select an action, press Record origins, click the fixture's "Store add item from code", select the new action: "Dispatched from" lists a `store-panel.ts` frame.

## 5. Docs, build

- [x] 5.1 Sync `openspec/specs/component-tree-ui`, `component-inspector`, `store-tab`, `messaging-tab`; user guide "Component tree", "Store", "Messaging", "Settings" (the switches are also in place); Antora `components.adoc`, `store.adoc`, `messaging.adoc`, `settings.adoc`; regenerate the Components screenshots.
- [x] 5.2 `bun run build`.
