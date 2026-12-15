## Context

Custom-scheme editor links (`vscode://`, `zed://`, `jetbrains://navigate`, Custom URL with another scheme) go to the OS through `openExternal`, which both the panel/panes (`SidebarDebugHost.openExternal`) and the DevTools link handler (`devtools.ts`) implement as `chrome.tabs.update(inspectedTabId, { url })`. Round 44 chose it because `window.open` from an extension page left an empty tab (round 44 bug 6) and the devtools page has no user gesture. For an external scheme Chrome starts a navigation in the app tab, checks the protocol, shows its "Open <app>?" prompt and never commits; whether the renderer's `beforeunload` runs first is not documented and was never measured. Headless Chrome has no protocol handlers, so a `vscode://` launch there does nothing outside the browser.

## Decisions

### D1 Reproduce finding 1 first, in real headless DevTools

Guard page: a fixture route (or a page under `e2e/fixtures/*/public`, never the user's servers) whose script adds `beforeunload` with `event.preventDefault(); event.returnValue = ''` and records each call in `sessionStorage` and on `window.__guardCalls`. The test clicks the page once (Chrome only prompts after a user gesture on the page; `page.mouse.click` on the body gives sticky activation), opens the Aurelia panel through `e2e/helpers/devtools-cdp.ts`, sets the VS Code preset and a project root, and presses Open in editor for `user-card` (v2) and `counter` (v1, first) with `chrome.tabs.update` NOT stubbed. It listens for `page.on('dialog')` (type `beforeunload`), reads `__guardCalls` and `location.href` afterwards, and counts the browser context's pages. Second run: the page paused at a breakpoint (the existing pause helper used by the Sources pane tests, paused in the counter's `increment`), then Open in editor from the panel, then resume; record whether the navigation waits, the dialog shows after resume, or nothing happens. Both runs also for a console link through the link handler (same opener). Record every answer in Results.

### D2 Outcome A: no guard, no navigation

If no `beforeunload` dialog or guard call happens, the URL stays and no page is added, in both runs: keep `tabs.update`, record the result and the Chrome version in Results and `docs/team/architecture.md`, and add the branded-Chrome check to the user's manual checklist (headless has no handler, so branded Chrome with VS Code installed is the last word).

### D3 Outcome B: the guard runs or the tab navigates

Replace the handoff for custom schemes in one shared opener, in this order of preference, taking the first that passes the D1 test (no guard call, URL unchanged, page count unchanged after 2 s) on both surfaces:

1. From the panel and panes, inside the click: navigate a hidden `<iframe>` in the extension page itself to the link (`iframe.src = url`, removed after 1 s). The extension page has the user gesture, the app tab is not touched, and no tab is created. The devtools-page link handler has no gesture, so it uses option 2.
2. A background tab: `chrome.tabs.create({ url, active: false })`, then `chrome.tabs.remove(id)` once `tabs.onUpdated` reports it complete or after 2 s, whichever comes first; the tab is closed, so round 44 bug 6 (an empty tab left behind) stays fixed. `tabs.create` and `tabs.remove` on tabs the extension created need no `tabs` permission.
3. Neither works: keep `tabs.update`, record why, and say in the guide that a page with a "Leave site?" guard may ask before the editor opens.

The choice and the reason go into design Results and `docs/team/architecture.md`. No new manifest permission: if only a way that needs one works, nothing is built and the question goes to the user.

### D4 "Sent … to" for custom schemes (finding 2)

`openEditorAt` announces `Sent <relative>:<line> to <editor>. If nothing opens, check that <editor> is installed.` for every custom-scheme open (`VS Code`, `Zed`, Custom URL as "your editor"); `Opened …` stays for `http(s)` opens the editor answered 2xx. `openEditorUrl` gets the comment `// shortcut: Chrome gives no answer for an external protocol, so a custom-scheme open counts as sent; upgrade if Chrome exposes protocol-handler results`. The link handler keeps returning `opened: 'editor'` for a handed-over link (a console click has nowhere to show text) and gets the same `shortcut:` comment.

### D5 JetBrains link messages name the project and both causes (finding 3)

The project name is computed once (`jetbrainsProject(root)`, the folder name `jetbrainsNavigateUrl` already uses) and put in the message: handed over: `<IDE> has no open-file service for the browser, so the file went to <IDE> through a jetbrains:// link for the project "<name>". If it does not open, set the project root in Settings to the folder <IDE> has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins).<copied>`; opener failed: `<IDE> has no open-file service for the browser and the jetbrains:// link for the project "<name>" could not be opened. Set the project root in Settings to the folder <IDE> has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins).<copied>`.

### D6 No port scan in `openEditorUrl` (finding 4)

`openEditorUrl` returns `{ kind: 'no-answer', others: [] }`; `openEditorAt` calls the exported `findJetBrainsIdes` itself for a JetBrains `no-answer`, so the Open in editor message keeps naming other running IDEs and the link handler falls back to Sources at once.

## Risks / Trade-offs

- Headless Chrome may treat the external protocol differently from branded Chrome (no handler, no prompt); D1 measures what headless can show (the guard, the navigation, the tab count) and the branded check goes to the user's manual list either way.
- D3 option 1 (iframe) may be blocked by Chrome for external protocols from subframes; option 2 shows a tab for up to 2 s in the tab strip (background, not focused).
- D4 makes successful VS Code opens sound less certain; that is the truth Chrome gives us.

## Results

To be filled by the developer: the D1 answers (normal, paused, console link; Chrome version), the outcome (A or B) and, for B, which way and why.
