## Context

Open in editor for a component runs `SidebarDebugHost.locateForEditor` (`src/sidebar/sidebar-debug-host.ts`, about line 1233): the hook's `getComponentType` returns the class text, `SourceLocator.findFunction` looks for its first `NEEDLE_LENGTH` characters in every script from `pageScripts()` (`chrome.devtools.inspectedWindow.getResources()`, read through `text()`), maps the hit through the script's source map, and only when nothing matches falls back to `byName` over the cached maps' `sources`. The message the user saw is `NOT_FOUND`, so both `findFunction` and `byName` came back empty. All three surfaces share this host and locator.

A Vite dev server serves every module as its own script (`/src/app.ts`, `/src/components/user-card.ts`, `/@fs/...`, `/node_modules/.vite/deps/...`), transformed by esbuild, each with an inline `data:` source map; modules imported after an HMR update carry `?t=<timestamp>`, and some are requested with `?import`. The user measured that the class text is in the served module.

Sidebar panes: `chrome.devtools.panels.elements.createSidebarPane` (line ~223) and `chrome.devtools.panels.sources.createSidebarPane` (line ~504) call `setPage` only. `ExtensionSidebarPane.setHeight(height)` takes a CSS length that the DevTools front-end applies to the pane's view element; without it Chrome uses a fixed default (about 150 to 200 px).

## Decisions

### D1 Reproduce bug 1 before changing code

A new e2e spec starts the v2 fixture with `vite --port 4193 --strictPort` (a `webServer` entry used only by this spec's project, or started in the spec's `beforeAll` with `Bun.spawn` and stopped in `afterAll`; never 4173 or 5173, never the fixture's `dev` script) and opens the panel in real headless DevTools. With the project root set and the custom-scheme opener replaced by a recording stub, it presses Open in editor for `user-card` and for `app` and expects the recorded link to contain `src/components/user-card.ts` and `src/app.ts`. It must fail on today's code before anything else changes; if it passes, the spec also runs Open in editor after an edit-triggered HMR update (touching a copy of the fixture in `C:/tmp/qa48-devfixture`, never the repo fixture) and after a reload, as the user did.

Then measure, through the panel's `evalIn` and the locator, in this order, and record each answer in Results:

1. the hook's class text for `user-card` (does it equal `fetch(url).text()` around the class, or does sanitizing, `__decorateClass` lowering or a truncation change the first characters?);
2. `getResources()`: are `/src/app.ts` and `/src/components/user-card.ts` listed, with which `type` and which URL (with `?t=` or `?import`)? `pageScripts()` may filter by `type === 'script'` while dev modules come as another type;
3. `text()` for those URLs: does `getContent` return the module, and does it equal the fetched text?
4. `byName('user-card')`: do the inline maps' `sources` (`user-card.ts` relative or absolute, `/@fs/` prefixed) pass the basename and project-root checks?

### D2 Fix the failing step once, in shared code

The fix goes where D1 finds the break (the `pageScripts()` filter, URL normalisation of the `?t=`/`?import` query, the needle taken from the hook text, or the source path rules for dev maps), with a failing unit test first that uses the measured shapes (URLs, resource types, map `sources`). No dev-server special case in callers: every surface keeps calling `locateForEditor`. The fix keeps the built-bundle path unchanged (the existing Open in editor e2e on 4192, 4174 and 4175 stay green).

### D3 Pane height follows content

The pane page (both `sidebar.html` and `sources.html`, through the shared shell so one place does it) watches its content with one `ResizeObserver` on the content root (measured with `height: auto`, so the report does not grow with the iframe and never loops) and posts `{ pane, tabId, height }` on a `BroadcastChannel('au-devtools-pane-height')`, at most once per animation frame and only when the height changed by at least 4 px. The devtools page listens, ignores other `tabId`s (several DevTools windows share the channel), and calls `pane.setHeight(\`min(${Math.max(200, height)}px, 100vh)\`)`; `100vh` in the DevTools document is the DevTools window height, so a tall pane scrolls inside itself instead of pushing past the window. Why not a fixed `100vh`: an almost empty pane (no Aurelia, nothing selected) would fill the whole sidebar. Why not `chrome.runtime` messaging: the devtools page and the pane are pages of the same extension origin, and a `BroadcastChannel` needs no background round trip.

Round 44 bug 5 stays fixed: the Sources pane's Bindables test ("Bindables readable at a pause") keeps passing, and the new height is at least the old default.

## Risks / Trade-offs

- The cause of bug 1 may not reproduce in headless Chrome for Testing (user's branded Chrome, own dev server, an HMR state). Then the change records the four measurements, keeps the e2e as a guard, fixes nothing it cannot show failing and adds the case to the user's manual checklist with the exact steps; the bug stays open.
- A height feedback loop (content sized to the iframe) would grow the pane on every report; D3 measures the content root with `height: auto` and the 4 px threshold, and a unit test checks that a report equal to the current height sends nothing.
- `setHeight` with a CSS `min()` relies on the front-end applying the string as a style value; the e2e reads the pane iframe's real height. If the front-end rejects it, the fallback is a plain pixel value clamped by the devtools page.

## Results

### Bug 1 (e2e/tests/dev-server-editor-devtools.spec.ts, v2 fixture on vite --port 4193)

- Reproduction on the old code: Open in editor for `user-card` and `app` worked on the first load; after a reload with DevTools open `user-card` failed with "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build." This matches "even after reload".
- Step 1, hook text: the same before and after the reload (`class UserCard {
  constructor() {
    __publicField(this, "name", __runInitiali...`). Not the cause.
- Step 2, getResources (130 resources both times): before the reload `/src/components/user-card.ts` and `/src/app.ts` were type `script` (12910 and 29028 characters, the served modules). After the reload the same URLs were listed once each, as type `sm-script` (759 and 6594 characters, the TypeScript originals from the inline maps). Vite's inline map names the module's own URL as its source, and DevTools keeps one resource per URL, so the original hides the served module. `pageScripts()` keeps only `script` and `document`, so the module dropped out of the search. **This is the failing step.**
- Step 3, text(): getContent of the `sm-script` returns the TypeScript original, which never contains the compiled class text; a fetch of the URL returns the served module, which does.
- Step 4, byName: not reached on the first load (findFunction hit); after the reload the module's map was missing with the module, so it found nothing.
- Fix (D2): `mappedOriginals()` in `src/shared/open-resource.ts` lists the http(s) `sm-script` URLs that are not also listed as `script`. `SourceLocator.findFunction` searches them only when no listed script has the code, fetching each served module once (in parallel, cached with the other texts), so built bundles never pay for it. Both locators (`SidebarDebugHost`, which the panel, Elements pane and Sources pane share, and the devtools page link handler) pass it. The e2e passed 10 of 10 runs after the fix, for the panel and the Elements pane; the built-fixture `open-in-editor-devtools` spec stayed green (22 passed).
- HMR `?t=` URLs were not measured: the reload reproduced the bug, so task 1.2's HMR step did not apply.
