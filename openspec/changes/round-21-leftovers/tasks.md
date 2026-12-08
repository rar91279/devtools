# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E headless (`bun run build`, then `bun x playwright test --config=e2e/playwright.config.ts <spec>`), never `HEADED`, never ports 4180/4181. No fixture changes. Record the unit test count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Bookkeeping

- [x] 1.1 Tick the review tasks of D1.

## 2. Hook memory

- [x] 2.1 Unit first (D2): 1000 re-reads of one component keep the lookup size constant; reading 20 components keeps the entries of the last 16 only; an expanded child of a component stays expandable after 10 re-reads of it; an entry of a component whose controller is gone is deleted when Check collects; an unknown id expands and copies to `null`.
- [x] 2.2 Implement D2.
- [x] 2.3 Unit first (D3, fake `FinalizationRegistry`): the callback deletes the id; a live id stays. Implement.
- [x] 2.4 Unit first (D4): a ring entry whose binding is collected (fake `WeakRef`) is skipped by `recent()`; live entries unchanged. Implement.
- [x] 2.5 Unit first (D5): after the close message `getMessageLog().recording` is false and a dispatch adds no store record; the Store tab sends `configureStoreLog({ recording: true })` after a snapshot read, `false` when paused. Implement.
- [x] 2.6 E2E (`leak-check-devtools.spec.ts`, v2): select a component on a route, open Properties and expand one value, leave the route, Check: the component is not reported.

## 3. Values and editing

- [x] 3.1 Unit first (D6): `undefined` on a null row gives `undefined`; `null` on an undefined row gives `null`; `"undefined"` gives the text. Implement; user guide and Antora editing sentence.
- [x] 3.2 Unit first (D7): an Aurelia 1 `AccessKeyed` with a `LiteralPrimitive` key reads `items[0]`. Implement.

## 4. Router

- [x] 4.1 List every reader of `RouteTestResult.rest` (panel and tests); none may change meaning for a parent level. (Readers: `router-tab.ts` `describeTest` notes, which read the last level only; `levelsOf` and the tree walk read `route` and `child` only; the hook and router-tab unit tests.)
- [x] 4.2 Unit first (D8, `tests/router-tab.spec.ts` and the hook router spec): the two scenarios of the `panel-router-tab` delta (parent `reports/:quarter?` with `rest` `missing`; a redirecting child under it); `testV1` keeps `rest` next to `child`; today's nested scenarios unchanged. Implement.
- [x] 4.3 Aurelia 1 router e2e specs three times.

## 5. Copy

- [x] 5.1 Unit first (D9): the Definition row reads "Native <slot>" with the title. Implement; user guide Definition row, Antora page, main spec via the delta.

## 6. Messaging

- [x] 6.1 Unit first (D10, fake timers): Subscribers visible and recording, a poll with a new entry reads the snapshot once; a poll with none reads nothing; paused or hidden, no poll. Implement; guide sentence.
- [x] 6.2 E2E (v2): on Subscribers, click + three times; the `counter:changed` published count rises to 3 without Refresh.

## 7. Scope chain e2e

- [x] 7.1 D11 in `scope-chain-devtools.spec.ts`; green three times in a row.

## 8. Check

- [x] 8.1 Main specs synced from the deltas; `openspec validate round-21-leftovers --strict`.
- [x] 8.2 `bun test` (count = baseline + new tests), `bun run lint`, `bun run build`; `dist/build/prehook.js` byte-identical.
- [x] 8.3 Full Playwright suite once with no rerun; Aurelia 1 specs three times; `e2e/docs/screenshots.spec.ts` with no image change beyond noise (the Definition row is not in a screenshot; regenerate it if it is).
- [x] 8.4 Senior Engineer review: approve, 4 findings, none actionable.
