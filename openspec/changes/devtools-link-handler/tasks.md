# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Spikes (record the outcome under "Notes from the build")

- [ ] 1.1 Custom-scheme editor URL from the handler: in headed Chrome (manual, local only) register the handler, choose AureliaDevTools in Link handling, click a Console link with the VS Code preset. Does `window.open('vscode://…')` from the devtools page launch it? If not, use the background `chrome.tabs.update(inspectedTabId, { url })` path (design D4). No permission either way.
- [ ] 1.2 Which URL does a Console stack link pass when a workspace folder is connected (seeded `devtools.file_system_paths`, as `workspace-devtools.spec.ts`)? Expected: the network or source-map URL, not `file:///…`. If it is `file:` the click does nothing; write that in the user guide's limits.
- [ ] 1.3 Confirm 1-based line and column and `undefined` for line 1 by logging the handler arguments for a link to line 1 and to line 12.

## 2. Resolution

- [ ] 2.1 `tests/link-handler.spec.ts`: every scenario of `specs/devtools-link-handling` marked [unit] (mapped bundle, original URL, webpack URL, missing line and column, detected root once per origin, no project folder, compiled code, other origin, outside root, single `openResource` on fallback, JetBrains `no-cors` fetch, VS Code custom scheme). Implement `src/devtools/link-handler.ts` with injected deps; move `fetchText` and `openEditorUrl` into `src/shared/editor-link.ts` (debug host imports them; existing tests stay green).

## 3. Registration

- [ ] 3.1 Unit: `devtools.ts` registers once, tolerates a missing API, clears the root cache on `onNavigated`; panel and pane boot never call `setOpenResourceHandler`. Implement in `devtools.ts` (page scripts through `inspectedWindow.getResources`, prefs from `localStorage` `au-devtools.editor`).

## 4. Settings hint

- [ ] 4.1 `tests/settings-page.spec.ts`: Link handling sentence in the Editor group on both surfaces. Implement in `settings-page.html`.

## 5. E2E, docs, build

- [ ] 5.1 New `e2e/tests/link-handler-devtools.spec.ts` (`launchWithDevTools`, headless): save the JetBrains preset and the fixture root, set the frontend setting `open-link-handler` to the extension origin and run the "Open using AureliaDevTools" link action for a Console error link to `broken-widget.ts` through CDP on the `devtools://` target (`Linkifier.linkActions`; internal API, skip with a message when the module path is missing, as `workspace-devtools.spec.ts`). Intercept `http://localhost:63342/api/file/**` with `context.route` and assert the path and line. Second case: a link to another origin calls Sources (assert the Sources selection URL).
- [ ] 5.2 Settings e2e: the hint is visible (`settings` spec).
- [ ] 5.3 Sync `openspec/specs` (new `devtools-link-handling`, `devtools-settings`); `docs/user-guide.md` (Open in editor: "Open DevTools links in your editor", how to choose and how to switch back to "Auto", the limits: other origins and compiled code open in Sources, workspace `file:` locations, reopen DevTools after updating the extension); Antora `settings.adoc` (Editor group) and `console.adoc`.
- [ ] 5.4 `bun test`, `bun run lint`, touched e2e and `bun run build` green; `build/devtools.js` grew by at most 10 KB minified.
