# Design

## Context

`manifest.json` at HEAD: `"permissions": ["activeTab"]`; `host_permissions` `file:///*`, `http://*/*`, `https://*/*`; content scripts on `<all_urls>` (the MAIN-world pre-hook at `document_start`, the isolated content script); a devtools page; a background service worker. `grep` in `src`: no `chrome.scripting`, no `chrome.tabs.query`, no `captureVisibleTab`; `chrome.tabs.update(inspectedTabId, { url })` (custom-scheme editor links) and `chrome.tabs.sendMessage` need no permission. Open in editor asks the JetBrains built-in server on `localhost` ports 63342-63352 from extension pages, which needs host access to `http://localhost/*` (covered by `http://*/*`). The hook (`build/hook.js`) is part of the package and evaluated through `chrome.devtools.inspectedWindow.eval`. Chrome Web Store: short description at most 132 characters; screenshots 1280x800 or 640x400, up to five; small promo tile 440x280.

## Decisions

**D1 Audit.** A table in `listing.md`: permission, the code that needs it (file and function), the user-facing reason. Remove `activeTab` if no row can be filled; then the full Playwright suite once (the extension loads and every tab works). Keep `host_permissions`: the content scripts detect Aurelia on any page the developer opens (`file://` for local builds), and the local IDE request needs `http://localhost`. Narrowing `host_permissions` to `localhost` would break nothing only if content scripts alone carry detection; checked in the audit and recorded, not changed without an ASK USER.

**D2 Listing.** `docs/store/listing.md` sections: Name `Aurelia DevTools`; Short description (D-copy); Long description from the README feature list (nine tabs, Elements pane, Aurelia 1 and 2); Category Developer Tools; Single purpose `Inspect and debug Aurelia 1 and 2 applications inside Chrome DevTools.`; Permission justifications (D1); Remote code `No. All code ships in the package; the page-side hook is a bundled file evaluated by DevTools.`; Data use `The extension collects no user data.`

**D3 Images.** `STORE=1` runs the docs screenshot setup at a 1280x800 viewport and writes `docs/store/1-components.png`, `2-timeline.png`, `3-profiler.png`, `4-memory.png`, `5-elements-pane.png`, plus `promo-small.png` (440x280: `images/128.png` and the name on the panel background, rendered from a static HTML page in the spec). Light theme. The default run is unchanged.

**D4 Privacy policy.** Sections kept; content corrected: permissions exactly as the manifest after D1; storage: "Settings and remembered filters are kept in the extension's local storage on your computer."; files: "Profiles, Store exports and saved pages are written only when you save them, to a place you choose."; network: "When you press Open in editor, the extension asks your own IDE on your computer (localhost) to open the file. Nothing else is sent anywhere."; no analytics, no third parties; "Last updated" set to the RC1 date.

## Copy

Short description: `Inspect Aurelia 1 and 2 apps in Chrome DevTools: components, bindings, timeline, profiler, memory, router, DI, store and messaging.` (125 characters). The rest as in D2 and D4.

## Risks

- Removing `activeTab` after an RC is installed is harmless (a removed permission never prompts).
- Screenshots go stale with UI changes; item 11 reruns `STORE=1` on the RC1 build.
