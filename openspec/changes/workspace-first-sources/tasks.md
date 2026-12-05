# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never set HEADED; never touch ports 4180/4181).

## 1. Spike

- [ ] 1.1 In real DevTools over the CDP helpers on the v2 production fixture: call `chrome.devtools.panels.openResource('http://localhost:4173/src/components/broken-widget.ts', 11, 0, cb)` from the panel page and record what `cb` receives and what `SOURCES_SELECTION` shows; repeat with a bogus URL (expect `{ isError: true, code: 'E_NOTFOUND' }`). Repeat on the v1 fixture with a `webpack:///./src/...` URL. Record results in `docs/team/aurelia-capabilities.md` (new section "openResource and source-map originals").

## 2. Locator and debug host

- [ ] 2.1 `tests/source-locator.spec.ts`: `locate` returns `url` for Vite relative sources, `sourceRoot`, `webpack://` (kept as written) and `/@fs/` sources. Implement.
- [ ] 2.2 `tests/sidebar-debug-host.spec.ts`: `openSourceSite` order (original, then bundle on error status, then failure), no map, located error, callback `undefined` = success, the four messages, `navigate()` with a `{ site }` result keeps `true` / `{ error }`. Implement `SiteOpenResult` and the new `openSite`.

## 3. Hook and inspector

- [ ] 3.1 Hook unit test: `getDefinition` returns `hasType`. Implement in `definitionInfo`.
- [ ] 3.2 `tests/inspector-view.spec.ts`: new `NAV_ERRORS` texts with the "Why?" link, `HookCallError` form, disabled Open in Sources / Open in editor when `hasType` is `false` (compare attributes, never DOM elements). Implement.
- [ ] 3.3 Timeline, Messaging and inspector Errors rows announce the `SiteOpenResult` message (unit). Implement.

## 4. E2E

- [ ] 4.1 `e2e/helpers/devtools-cdp.ts`: `launchWithDevTools({ preferences })` writes `Default/Preferences` in the temp profile before launch.
- [ ] 4.2 `e2e/tests/workspace-devtools.spec.ts`: (a) without a workspace, Open in Sources on the broken widget error row shows `src/components/broken-widget.ts`; (b) with `devtools.file_system_paths` seeded with the v2 fixture folder, Open in Sources on `user-card` (inspector) and on the error row shows `file:///…/aurelia-app/src/components/…`; (c) v1 fixture: Open in Sources on the `message-log` subscriber shows `src/components/message-log.js`. If the folder never loads (pref format changed), fail with a message naming the pref.

## 5. Docs and build

- [ ] 5.1 Sync `openspec/specs/component-source-navigation`; user guide "Inspector" / "Troubleshooting"; Antora `components.adoc`, `timeline.adoc`, `troubleshooting.adoc` ("Open in Sources shows compiled code" explains the three outcomes; remove the known limitation about the missing class).
- [ ] 5.2 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
