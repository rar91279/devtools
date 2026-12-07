# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Spikes (record the outcome under "Notes from the build")

- [x] 1.1 Custom-scheme editor URL from the handler: in headed Chrome (manual, local only) register the handler, choose AureliaDevTools in Link handling, click a Console link with the VS Code preset. Does `window.open('vscode://…')` from the devtools page launch it? If not, use the background `chrome.tabs.update(inspectedTabId, { url })` path (design D4). No permission either way. Checked by the user on 2026-12-07 in headed Chrome: Chrome shows the "Open Visual Studio Code?" dialog and VS Code opens the file.
- [x] 1.2 Which URL does a Console stack link pass when a workspace folder is connected (seeded `devtools.file_system_paths`, as `workspace-devtools.spec.ts`)? Expected: the network or source-map URL, not `file:///…`. If it is `file:` the click does nothing; write that in the user guide's limits.
- [x] 1.3 Confirm 1-based line and column and `undefined` for line 1 by logging the handler arguments for a link to line 1 and to line 12.

## 2. Resolution

- [x] 2.1 `tests/link-handler.spec.ts`: every scenario of `specs/devtools-link-handling` marked [unit] (mapped bundle, original URL, webpack URL, missing line and column, detected root once per origin, no project folder, compiled code, other origin, outside root, single `openResource` on fallback, JetBrains `no-cors` fetch, VS Code custom scheme). Implement `src/devtools/link-handler.ts` with injected deps; move `fetchText` and `openEditorUrl` into `src/shared/editor-link.ts` (debug host imports them; existing tests stay green).

## 3. Registration

- [x] 3.1 Unit: `devtools.ts` registers once, tolerates a missing API, clears the root cache on `onNavigated`; panel and pane boot never call `setOpenResourceHandler`. Implement in `devtools.ts` (page scripts through `inspectedWindow.getResources`, prefs from `localStorage` `au-devtools.editor`).

## 4. Settings hint

- [x] 4.1 `tests/settings-page.spec.ts`: Link handling sentence in the Editor group on both surfaces. Implement in `settings-page.html`.

## 5. E2E, docs, build

- [x] 5.1 New `e2e/tests/link-handler-devtools.spec.ts` (`launchWithDevTools`, headless): save the JetBrains preset and the fixture root, set the frontend setting `open-link-handler` to the extension origin and run the "Open using AureliaDevTools" link action for a Console error link to `broken-widget.ts` through CDP on the `devtools://` target (`Linkifier.linkActions`; internal API, skip with a message when the module path is missing, as `workspace-devtools.spec.ts`). Intercept `http://localhost:63342/api/file/**` with `context.route` and assert the path and line. Second case: a link to another origin calls Sources (assert the Sources selection URL).
- [x] 5.2 Settings e2e: the hint is visible (`settings` spec).
- [x] 5.3 Sync `openspec/specs` (new `devtools-link-handling`, `devtools-settings`); `docs/user-guide.md` (Open in editor: "Open DevTools links in your editor", how to choose and how to switch back to "Auto", the limits: other origins and compiled code open in Sources, workspace `file:` locations, reopen DevTools after updating the extension); Antora `settings.adoc` (Editor group) and `console.adoc`.
- [x] 5.4 `bun test`, `bun run lint`, touched e2e and `bun run build` green; `build/devtools.js` grew by at most 10 KB minified.

## Notes from the build

- Spike 1.1 (headless, Chrome for Testing with real DevTools): `window.open('vscode://…')` from the devtools page is not blocked, but it left an empty extra tab. `chrome.tabs` is available in the devtools page itself, and `chrome.tabs.update(inspectedTabId, { url })` kept the inspected page and opened no tab, without a gesture or a permission. So custom-scheme links use `tabs.update` straight from the devtools page; the background worker is not involved (design D4 adjusted). Whether the OS dialog then launches the editor could not be checked headless; a manual check in headed Chrome is still open.
- Spike 1.2: with the fixture folder in Sources > Workspace, the Console error link to `broken-widget.ts` still resolves to `http://localhost:4173/src/components/broken-widget.ts`, not `file:///…`; the Revealer swaps in the workspace file only when it reveals. So workspace users get the editor too.
- Spike 1.3: `ExtensionServer.handleOpenURL` sends `lineNumber ? lineNumber + 1 : undefined` (same for the column), so positions are 1-based and line 1 / column 1 arrive as `undefined`; the handler defaults them to 1.
- `build/devtools.js` had to become a module script (`<script type="module">`, no IIFE wrapper) so it can import the source-map code; Rollup puts that code into a chunk shared with the surfaces. Bundle growth: `devtools.js` +2.0 KB, plus the 7.8 KB shared chunk (editor-link, source-map, source-locator, workspace-root, preferences): about 9.8 KB in total, within the 10 KB budget.
- Webpack and `file:` originals are never treated as compiled code, so Aurelia 1 `.js` originals open in the editor.
- The e2e intercepts `http://localhost:63342/*` with CDP `Fetch` on the devtools page target (new `devtoolsPage()` helper), so no request reaches a JetBrains IDE that may be running on the test machine. The other-origin case uses the v1 fixture's `style.css` loaded into the v2 page.
- "Surfaces do not register" is a source scan in `tests/devtools-panel.spec.ts`: only `src/devtools/devtools.ts` mentions `setOpenResourceHandler`.
