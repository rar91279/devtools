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

### D3 Sources pane height follows content

Measured first in real headless DevTools: in the Elements panel the Aurelia pane is a tab of the sidebar's tabbed pane and already fills the tab (iframe 297 px = the tab's view container; a `setHeight` value is applied to the view element but the flex layout shrinks it to the tab). The Sources sidebar is tabbed only in its narrow layout; in a wide window (or with the DevTools setting "Panel layout: horizontal", `sidebar-position: right`) it stacks the debugger sections and the extension panes as expandable sections, and there Chrome honours the height of the extension section, which keeps its fixed default without `setHeight`. That is the user's screenshot. So only the Sources pane follows its content; the Elements pane is left as it is.

The devtools page already receives the pane's `Window` in `onShown` (same extension origin, as for the selection hand-off), so it observes the pane's root element `sources-app` directly with one `ResizeObserver` of the pane's own window (`src/devtools/pane-height.ts`, once per root) and calls `pane.setHeight('min(<n>px, 100vh)')`, with n the content height raised to at least 200, when the height changed by 4 px or more. ResizeObserver callbacks run at most once per frame. `100vh` in the DevTools document is the DevTools window height, so a taller pane scrolls inside itself. No BroadcastChannel, no pane-side reporter and no tab-id filter: each DevTools window's devtools page only sees its own pane window. The pane root is `display: block` and `.sidebar` lost its `min-height: 100%`, so the measured height is the content's and cannot grow with the pane (no loop). Why not a fixed `100vh`: an almost empty pane (no Aurelia, nothing selected) would push the debugger sections away.

Round 44 bug 5 stays fixed: the Sources pane's Bindables test keeps passing in the tabbed layout, and the stacked layout gets the content height, at least 200 px.

## Risks / Trade-offs

- The cause of bug 1 may not reproduce in headless Chrome for Testing (user's branded Chrome, own dev server, an HMR state). Then the change records the four measurements, keeps the e2e as a guard, fixes nothing it cannot show failing and adds the case to the user's manual checklist with the exact steps; the bug stays open.
- A height feedback loop (content sized to the iframe) would grow the pane on every report; D3 measures the content root with `height: auto` and the 4 px threshold, and a unit test checks that a report equal to the current height sends nothing.
- `setHeight` with a CSS `min()` relies on the front-end applying the string as a style value; the e2e reads the pane iframe's real height. If the front-end rejects it, the fallback is a plain pixel value clamped by the devtools page.

## Results

### Bug 2 (e2e/tests/sources-pane-devtools.spec.ts, "Aurelia pane height in the stacked Sources sidebar")

- Elements pane (tab layout): iframe 297 px with 510 px of content, the whole tab; no change needed.
- Sources pane, narrow layout (tabbed): fills its tab (197 px); unchanged.
- Sources pane, wide layout (`sidebar-position: right`), at a pause in `increment` with `user-card` shown: the new e2e failed with the `setHeight` call disabled; with it the pane is 528 px for 525 px of content on Aurelia 1 and 487 px for 484 px on Aurelia 2 (DevTools window 624 px). With nothing selected the section is 200 px. All 7 tests of the spec pass, including "shows the Bindables rows at a pause without scrolling the pane" on both fixtures.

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

### Docs

Guide and Antora (settings.adoc, components.adoc) say that Open in editor works on a Vite dev server without a build and that the Aurelia section in the stacked Sources sidebar grows with its content. The sources-pane.png screenshot is taken in the tabbed Sources layout, which this change leaves as it was, so it was not retaken.

### Manual checklist for QA

- On your own Vite dev server (no build), reload the page with DevTools open, select user-card and app and press Open in editor: the file opens (or the editor link is sent), no "Could not find this code" message.
- Branded Chrome, wide DevTools window (or Settings > Preferences > Panel layout: horizontal): Sources > Aurelia section, pause in increment with user-card selected: the section is as tall as its content, up to the window, with no empty sidebar below a scrolling pane; with nothing selected it is about 200 px.
- Elements > Aurelia tab still fills the sidebar tab.
