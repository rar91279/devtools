# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 Hook unit: `setOriginCapture`; `trimStack` drops the first line and hook frames, keeps 20 lines.
- [ ] 1.2 `store` unit: stack on app dispatch, `origin: 'store-tab'` on the extension's Dispatch, nothing while off (no `Error` created); 1,000 dispatches stay within the budget.
- [ ] 1.3 `message-log` unit: stack on publish, `origin: 'messaging-tab'` on the extension's Publish, nothing while off.

## 2. Settings

- [ ] 2.1 `settings-page` + shell unit: checkbox and hint in the panel only, pref `recordOrigins`, pushed on connect, reload and change; focus target for "Open Settings".

## 3. Store and Messaging

- [ ] 3.1 `store-tab` unit: "Dispatched from" with `<stack-trace>` (app frame first), the three no-stack texts, "Open Settings", no section on `@init`.
- [ ] 3.2 `messaging-tab` unit: "Published from" with the same states.

## 4. E2E, docs, build

- [ ] 4.1 E2E: `store-devtools.spec.ts` with the setting on, a fixture dispatch's `store-panel.ts` frame opens Sources; `messaging-devtools.spec.ts` the counter's message lists a `counter.ts` frame.
- [ ] 4.2 Sync `openspec/specs` (`devtools-settings`, `state-store-inspection`, `store-tab`, `message-bus-inspection`, `messaging-tab`); user guide Store, Messaging and Settings; Antora `store.adoc`, `messaging.adoc`, `settings.adoc`.
- [ ] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
