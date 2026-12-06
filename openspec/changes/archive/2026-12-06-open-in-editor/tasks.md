# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>`.

## 1. Spike

- [x] 1.1 In real Chrome with the built extension: from the panel page, `window.open('vscode://file/C:/tmp/x.ts:1:1')` and a `fetch` to `http://localhost:63342/api/file/...` with the IDE running. Record what happens (OS prompt, nothing, blocked) in `docs/team/aurelia-capabilities.md` §10 and pick D7 or the D8 clipboard path for custom schemes accordingly. Also confirm `getResources()` lists the fixture bundle with `type: 'script'` over the e2e-cdp helpers. Done headless: `window.open` returns a window and leaves the panel alive (OS prompt not observable); `getResources()` lists the bundle (the e2e passes through it). The JetBrains server answered on 63342 on the dev machine; no file was opened in it.

## 2. Pure modules

- [x] 2.1 `tests/source-map.spec.ts`: VLQ decode of known segments, `originalPositionFor` exact and between segments, lines without mappings, `data:` map, index map error. Implement `src/shared/source-map.ts`.
- [x] 2.2 `tests/editor-link.spec.ts`: Vite relative sources, `webpack://` prefixes, `/@fs/` and `file:` absolute paths, Windows root with backslashes and drive letter, `..` escape rejected, case-insensitive drive compare, template fill and encoding per scheme, missing placeholder. Implement `src/shared/editor-link.ts`.

## 3. Debug host

- [x] 3.1 `tests/sidebar-debug-host.spec.ts` with a `getResources` mock: function text found -> map fetched -> URL opened; site target; name fallback (one, several, none); cache reuse and clear on navigation; missing map; outside root; http vs custom scheme vs clipboard fallback; announcements. Implement `openInEditor(target)`.

## 4. Settings and actions

- [x] 4.1 `tests/settings-popover.spec.ts` and `tests/preferences.spec.ts`: Editor group, defaults, custom field, invalid template, storage sync. Implement in `settings-popover.ts|html`, `preferences.ts` (`PREF_EDITOR`), `devtools-shell.ts`.
- [x] 4.2 Unit tests for the action in the inspector menu, Router detail, Messaging rows and Timeline error detail (availability and disabled title). Implement.

## 5. E2E, docs, build

- [x] 5.1 `e2e/tests/open-in-editor-devtools.spec.ts` (real DevTools, since `getResources` needs it): set a root and a Custom URL `http://127.0.0.1:<port>/open?file={relativePath}&line={line}` served by a local test server (extension page requests do not reach `context.route`), assert the URL for `user-card`, the Router `UserDetail` route and the `counter:changed` subscriber on the production build, plus the Aurelia 1 subscriber (`src/components/message-log.js`); empty root shows the disabled title.
- [x] 5.2 Sync `openspec/specs` (`component-source-navigation`, `devtools-settings`); user guide and Antora `settings.adoc` (Editor group, presets, JetBrains note) and `troubleshooting.adoc` ("Open in editor does nothing"); architecture §12 R6-5 stays accurate.
- [x] 5.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
