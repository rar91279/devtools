# Tasks

TDD order: inside each group, write the failing test first, then implement until it passes. Unit gate: `bun test` (baseline 244 green, never lower). e2e gate: `bun run build && bunx playwright test --config=e2e/playwright.config.ts <file>`.

## 1. Fixture and e2e helpers

- [x] 1.1 Add query-flag handling to `e2e/fixtures/aurelia-app`: an inline head script for `?optout=global|meta|attr`, `refs.hideProp = true` in `main.ts` for `?hideProp`, a wait of `<ms>` before `start()` in `main.ts` for `?delayStart=<ms>`, and `App` resolving `IEventAggregator` and exposing `window.__fixtureEa`. Verify that the existing e2e suite stays green and that `/?hideProp` still renders the `h1`.
- [x] 1.2 Add `injectHook(page)` and `getTabPopup(context, url)` to `e2e/helpers/extension-utils.ts` (design D9). Verify that `getTabPopup` on `about:blank` returns `popups/missing.html` in a throwaway local run.

## 2. Types

- [x] 2.1 Append the `// main-world-early-hook` block to `src/shared/types.ts` (design D7): `HookEventKind`, `HookEvent`, `PreHook`, `PreHookApp`, `ReduxConnectionRecord`, `AppSummary`, `AureliaHooks.getApps`, and remove `AureliaHooks.Aurelia`. Verify that `bun run typecheck` passes.

## 3. DI helpers (`src/hook/di.ts`)

- [x] 3.1 Write `tests/hook-di.spec.ts` with fake containers. Cover: lookup by `friendlyName` in the root, lookup in an ancestor via `parent`, class key by `name`, an unknown name returns undefined, a mangled map under `u` with a preceding non-empty disposable map, `listRegistrations`, `resolverInstance` via `_state`, and `protoOf` by `constructor.name`. Verify that the tests fail (module missing).
- [x] 3.2 Implement `src/hook/di.ts` (design D5). Verify that `tests/hook-di.spec.ts` passes.
- [x] 3.3 Swap the `install.ts` call sites (`getRegistrationCount`, `getContainerOwnerName`, `extractEnhancedDependencies`, `extractAvailableServices`, `findProvidingContainer`) to `di.ts`, and add `unavailableReason` and the `{ error }` reply to the enhanced DI result. Add unit cases for reasons `build`, `v1` and none in `tests/hook-di.spec.ts`. Verify that `grep -rn "_resolvers\|_resolver\b" src/hook` has 0 hits and that `bun test` is green.

## 4. Pre-hook (`src/prehook/prehook.ts`)

- [x] 4.1 Write `tests/prehook.spec.ts` (happy-dom, imports the module). Cover: creates the global with the marker. Does not replace an existing global. Records an app from `au-started` with `detail`. Marks the app stopped on `au-stopped`. `aurelia-composed` sets version 1. Buffer cap: 12 events give 12/0, and 237 events give 200 held, oldest seq 38, dropped 37. Opt-out via global, meta and attribute at `DOMContentLoaded` deletes the global and removes the listeners. Posts `ready` once after install and a `detected` message on detection. An opted-out page (at `document_start` and at `DOMContentLoaded`) posts `disabled` and never `detected`. Verify that the tests fail.
- [x] 4.2 Implement `prehook.ts` (design D2) and pass the tests from 4.1. Verify that `bun test` is green.
- [x] 4.3 Add Redux shim tests to `tests/prehook.spec.ts`: no real extension (records connect, init, subscribe), real extension present before, real extension assigned after (setter chaining), and teardown restores the original. Also: "callable without a real extension returns an identity enhancer" (`ext()` does not throw and `ext()(next) === next`), "enhancer call forwards to a real extension" (call args and return value pass through, `ext.open` is the real `open`), a later `Object.defineProperty` on the key does not throw (descriptor is `configurable: true`), and after 1000 `send(action, state)` calls with no real extension the record's own keys are a subset of `name`, `initialState`, `listeners`, `real`. Also: "`pre.redux.shim` is the value of `window.__REDUX_DEVTOOLS_EXTENSION__`", "own connection is not forwarded" (real extension present; `connect({ name: 'au-devtools:default', __auDevtoolsOwn: true })`, then `init`, `subscribe` and `send`: the real `connect` is never called, and the connection is recorded with that name, `initialState` and listener), and "app connection is still forwarded" (same real extension; `connect({ name: 'default' })` reaches the real `connect`, `init`, `subscribe` and `send`). Then implement the shim (design D8). Verify that `bun test` is green.
- [x] 4.4 Add the Vite `prehook` mode, the `package.json` build step, and the `manifest.json` MAIN-world entry with `minimum_chrome_version: "111"` (design D1). Add a unit check that `dist/build/prehook.js` is ≤ 4096 bytes when present, and skip it when there is no build. Verify that `bun run build` emits `dist/build/prehook.js` and that `dist/manifest.json` has the entry.
- [x] 4.5 Write `e2e/tests/prehook.spec.ts`. Cover: the global is present on the fixture with no DevTools (acceptance 1). The manifest entry has `world: MAIN` and `run_at: document_start`. `hook.apps.length === 1` on `/` and on `/?hideProp` (acceptance 2). The global is absent after load for `?optout=global|meta|attr` (acceptance 5). There is no console output on `about:blank`. Verify that the spec passes.

## 5. Full hook attaches to the pre-hook

- [x] 5.1 Add unit cases (extend `tests/hook-instance-registry.spec.ts` or a new `tests/hook-attach.spec.ts`). Cover: `index.ts` keeps the same object identity and sets `__au_devtools_installed__`. `getAppRecords()` (`src/hook/apps.ts`) returns `pre.apps` v2 records with `container`, skips stopped apps, falls back to the `$aurelia` scan without a pre-hook, returns a v1 record from a v1 host `aurelia` property, and returns one `version: 1` record when `pre.version === 1` and nothing is scanned. `getApps()` maps those records to JSON. Verify that the tests fail, then implement `apps.ts` and the `index.ts`/`install.ts` changes (design D4) until they pass.
- [x] 5.2 Rewire `installRouterEventTap` to `di.getByName(appRootContainer, 'IEventAggregator')`. Add an e2e case in `e2e/tests/prehook.spec.ts`: `injectHook`, `startInteractionRecording()`, `__fixtureEa.publish('au:router:navigation-end', {})`, then assert a log entry within 1s. Also assert that the `<app>` DI data includes `IEventAggregator` (acceptance 4). Verify that the spec passes on the production fixture.

## 6. Detection without attribute selectors

- [x] 6.1 Replace the two `[au-started]` attribute unit tests (`tests/contentscript.spec.ts:26`, `tests/detector.spec.ts:51`) with `$au`/`window.Aurelia` cases. Add a detector case: a pre-hook `detected` window message sends one `aureliaDetected` runtime message, and a duplicate event does not send a second one. Add fallback cases: after a pre-hook `ready` (or `disabled`) message, an `au-started` window event sends nothing; with no pre-hook message, it sends one `aureliaDetected` with version 2. Verify that the new cases fail.
- [x] 6.2 Update `detector.ts` (message listener, `preHookSeen` gate on the fallback listeners, `sent` guard, drop the selector), `contentscript.ts` and the `devtools.ts` eval (drop the selector, read the pre-hook `version`) as in design D3. Verify that `bun test` is green and that `grep -rn "au-started\]" src` has 0 hits (acceptance 3).
- [x] 6.3 Add e2e cases to `e2e/tests/detection.spec.ts`: the fixture and `/?hideProp` give `getTabPopup` → `popups/enabled-v2.html` within 5s with no DevTools open, and `__AURELIA_DEVTOOLS_DETECTED_VERSION__ === 2`. `/?delayStart=2000` is detected after the delayed start without reload. `/?optout=global` keeps `getTabPopup` at `popups/missing.html` after the app starts. Verify that the existing detection tests stay green (acceptance 3).
- [x] 6.4 Remove "(You may have to reload this page)" from `src/popups/enabled-v2.html`. Extend `e2e/tests/popup.spec.ts` to assert no "reload" in the v2 popup text. Verify that the spec passes.

## 7. Detection reply and sidebar UX

- [x] 7.1 Add tests to `tests/sidebar-debug-host.spec.ts` for the `getDetectionState` eval string (it returns `hasPreHook` and `earlyEvents`) and for `reloadInspectedPage()` calling `chrome.devtools.inspectedWindow.reload` once. Implement design D6 in the host until they pass.
- [x] 7.2 Add tests to `tests/sidebar-app.spec.ts` with a fake host. Cover: precedence (disabled > detected > B > A > checking), the 300ms checking delay with fake timers, `diUnavailableReason` for none/`build`/`v1`, `earlyEventsNote` (null for 0, "12 early events", "200 early events, 37 dropped (buffer limit)"), the reload button calling the host once with no automatic reload across polls, and DI Retry refetching and focusing the section header. Verify that they fail, then implement the getters and template (one persistent `aria-live="polite"` wrapper, variant A/B copy, DI messages, early-events note, Retry) until they pass.
- [x] 7.3 Add an e2e case to `e2e/tests/sidebar.spec.ts`: `sidebar.html` at 200px width in variant B has `scrollWidth <= clientWidth`, the "Reload page" button is visible, and the live region persists across a state change. Verify that the spec passes.

## 8. Docs and integration

- [x] 8.1 Update the README "Opting out" section: the hook global exists briefly until `DOMContentLoaded` on opted-out pages. Add Chrome 111+ to the requirements. Verify the text is present.
- [x] 8.2 Full gate: `bun test` (≥ 244 plus new tests, all green, acceptance 6), `bun run lint`, `bun run build`, and the full Playwright suite green. Walk through the architecture §10 drift checklist and note the results in the change.

## Verification (8.2)

- `bun test`: 311 pass, 0 fail (baseline 244). `bun run lint`: 0 warnings. `bun run build`: green, `dist/build/prehook.js` is 2880 bytes.
- Playwright: 51 passed (full suite).
- Architecture §10 drift checklist:
  - [x] No `_resolvers`, `_resolver`, `hooks.Aurelia` or `[au-started]` in new or touched code. `install.ts` still has a pre-existing `globalThis.Aurelia.ListenerBinding` lookup in code this change did not touch.
  - [x] Page-side access uses `friendlyName`, `name`, `parent`, `container`, `get` and the reserved `_state` only.
  - [x] New hook calls are typed (`AureliaHooks.getApps`, `unavailableReason`, `{ error }` DI reply).
  - [x] No pushed data in this change.
  - [x] Only the pre-hook listeners and the Redux accessor run while DevTools is closed.
  - [x] `chrome.*` in the sidebar only through `sidebar-debug-host.ts` (`reloadInspectedPage`).
  - [x] No new CSS classes or tokens.
  - [x] v1: the DI section shows "Not available for Aurelia 1."; the rest of the v1 path is unchanged.

## Implementation notes (deviations)

- `tests/contentscript.spec.ts`: the `[au-started]` case became "an au-started attribute alone is not Aurelia 2" instead of a `$au` case, because the content script runs in the isolated world, where `$au` is never visible, so no `$au` scan was added there.
- `detector.ts`: the post-load DOM probe is also skipped once a pre-hook message was seen, not only the event fallbacks (same reason: the isolated world cannot read global opt-out flags).
- `Reload page` and `Retry` use the existing `.text-btn`, not `.tool-btn`, which is a fixed 24px icon button and would truncate the label.
- The early-events note uses the singular for one event ("1 early event").
- `getTabPopup` returns null for `about:blank`, whose URL the extension cannot read; the grey-popup e2e uses a plain `non-aurelia.html` fixture page instead.
- `DISnapshot` (v1 reply) also gained `unavailableReason`. `package.json` gained `watch:prehook` so `bun run start` builds the pre-hook too.
- CLAUDE.md (build output list) was not updated; it should mention `build/prehook.js`.
