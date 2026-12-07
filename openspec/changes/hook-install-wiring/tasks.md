# Tasks

Behaviour-neutral refactor with one listed fix (D3 catch). Record the baseline first (`bun test` count, `sha256sum dist/build/prehook.js` after `bun run build`, `wc -l src/hook/install.ts`). Every group ends with `bun test` and `bun run lint` green. E2E headless only; never `HEADED`; never ports 4180/4181.

Starts after `hook-snapshot-modules`.

## 1. Modules (D1, D2)

- [x] 1.1 Move the component info block into `createComponentInfo(deps)` (one commit, bodies unchanged except `deps.`; captured names in the commit body).
- [x] 1.2 Move the property watchers into `createPropertyWatchers(deps)` (one commit).

## 2. App events and records (D3, D4)

- [x] 2.1 New `tests/hook-app-events.spec.ts`: with fake records, an `au-started` on `document` runs the router tap, `messageLog.ensurePatched`, the page-load send, the tree refresh, the Performance track apply and `updates.onTreeChanged` in that order (spies through `install()` deps or module mocks); an `aurelia-composed` runs its handlers in order; a handler that throws does not stop the next one and nothing reaches `window` `error`; with record-on-start armed on Aurelia 1, `aurelia-composed` adopts each v1 root once. Fails on the throw case until D3.
- [x] 2.2 Implement D3 (`onAppEvent`, `adoptV1Roots`) and D4.
- [x] 2.3 `install.ts` calls `listen` for `au-started` and `aurelia-composed` once each (one loop over `appHandlers`; the names also appear in the `onAppEvent` type lists and `preHookTypes`, see design.md D3 and architecture §26.3); `grep -c "getAppRecords(window, pre)" src/hook/install.ts` is 1.

## 3. Dead code (D5)

- [x] 3.1 Remove `detachAllPropertyWatchers` and `findElementByComponentInfo` and the test case at `tests/hook-instance-registry.spec.ts` (`findElementByComponentInfo(infoB)`); `grep -rn "detachAllPropertyWatchers\|findElementByComponentInfo" src` is empty.

## 4. Proof

- [x] 4.1 `bun test`: the baseline count minus the removed case plus the new app-event tests; no other existing test edited.
- [x] 4.2 `bun run build`; `dist/build/prehook.js` byte-identical to the baseline.
- [x] 4.3 `grep -rln "_resolvers\?\b" src/hook` lists only `src/hook/v1.ts`; `prehook.spec.ts`, `hook-memory.spec.ts` and `hook-build.spec.ts` green.
- [x] 4.4 `wc -l src/hook/install.ts` ≤ 1400 (D6; else the count and reason in the commit body).
- [x] 4.5 Full Playwright suite, headless, green, with the Aurelia 1 specs run three times (startup adoption, composed order); `e2e/docs/screenshots.spec.ts`: only timestamp or bundle-hash noise (reverted).
- [x] 4.6 Architecture §4.1: drop the two methods if listed.
- [x] 4.7 Senior Engineer review: moved blocks shown as moved, handler order unchanged, the catch is the only behaviour change.
