## Context

Audit file `audit-round-37.md` group C; HEAD `bcc0544f`. `devtools.ts` near line 332: `if (sender.tab && sender.frameId === 0 && req.aureliaDetected && req.version)`; near line 326 `globalThis.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = ${version};`. `errors.ts` line 15: `const DOCS_URL = /https?:\/\/[^\s)'"<>]+/;`. `manifest.json` lines 15-25: the `web_accessible_resources` block. `openspec/specs/devtools-panel/spec.md` line 10 requires the panel page in `web_accessible_resources`; `docs/team/architecture.md` line 32 names it.

## Goals / Non-Goals

**Goals:**
- No other tab can change the inspected tab's detection state.
- No page text is evaluated as code in DevTools eval strings, and no page-chosen URL is offered as Docs.
- Nothing in the extension is exposed to web pages that does not need to be.
- Less code: the dead relay goes.

**Non-Goals:**
- Audit 17 (`onConnect` from any tab), a backlog row.
- Narrower `host_permissions` (not approved).

## Decisions

D1 (audit 3). Add `sender.tab.id === chrome.devtools.inspectedWindow.tabId` to the condition. Unit test with the `chrome` mock: a message from another tab id does nothing.

D2 (audit 16). `${version === 1 || version === 2 ? version : 'null'}`; with D1 the condition already requires a version. Unit test: version `'2;alert(1)'` evals `null`.

D3 (audit 4). Delete the listed code. Before deleting, grep each name (`emitDevtoolsEvent`, `createPropertyWatchers`, `tryEventDrivenWatching`, `useEventDrivenWatching`, `property-change`, `tree-change`, `aurelia-devtools:`) across `src`, `tests`, `e2e` and record the hits in the task; move `serializePropertyValue` next to its remaining user. Delete the tests that cover only the deleted code. Run the property-watch e2e specs on both fixtures.

D4 (audit 7). Remove the block. The devtools page, panel and sidebar load as extension pages from `chrome-extension://` and need no exposure. Change the devtools-panel requirement and `architecture.md` line 32. E2E: the panel, Elements sidebar and Sources pane open in real DevTools on both fixtures.

D5 (audit 10). First collect the docs URLs actually in Aurelia 1 and 2 error messages (`~/Code/aurelia-core` or `../aurelia-core`, the fixtures' `node_modules` for Aurelia 1; e.g. `docs.aurelia.io`, `aurelia.io/docs`) and list them in Results. Then `DOCS_URL` matches only `https://` on those hosts; any other URL gives no Docs link. Unit test: an AUR code message keeps its link; `https://evil.example/x` gives none.

## Risks / Trade-offs

- D4: a page that linked to an extension page (none known) stops working; extension pages opened by the extension itself are unaffected. The e2e proves the three surfaces.
- D5: a future Aurelia docs host needs a code change; the link is a convenience.

## Results

- D1, D2 (`4a92603e`): the detection listener checks `sender.tab?.id === chrome.devtools.inspectedWindow.tabId`. The version guard sits in `updateDetectionState` itself, so the second caller (the DevTools-open detection, whose version also comes from the page) is covered too. Tests in `tests/devtools-panel.spec.ts` failed before the fix.
- D3 (`9a0193ea`, `f96cfd12`): grep proof in tasks 2.1/2.2. Besides the listed parts, `attachPropertyWatchers`/`detachPropertyWatchers` on the hook object and `emitDevtoolsEvent?` in `HookApi` went. `startPropertyWatching` now starts the poll at once; a first snapshot that answers after a stop is dropped. On Aurelia 2 the legacy watchers had attached (and then delivered nothing, because the relay read `changes`/`snapshot`), so that fallback never polled; it now polls. `serializePropertyValue` moved to `src/hook/sanitize.ts`. The `component-live-state` "Watch before the fallback poll" requirement no longer names the legacy watchers (delta added).
- D4 (`dc36c42b`): block removed; `tests/release-files.spec.ts` checks the manifest. The surfaces load in real DevTools (task 3.3).
- D5: docs URLs printed by the frameworks, from the fixtures' installed packages (`../aurelia-core` is not on this machine):
  - Aurelia 2 (`@aurelia/*` dist, 24 hits): `https://docs.aurelia.io/developer-guides/error-messages/<range>/aur<code>`.
  - Aurelia 1 (`aurelia-templating-resources`, 6 hits, the innerHTML sanitizer warning): `https://aurelia.io/docs/binding/basics#element-content`.
  - `DOCS_URL` matches only `https://docs.aurelia.io` or `https://aurelia.io/docs`, followed by a path, query, fragment or the end, and only as a URL of its own (not inside another URL's query). Unit tests: both framework forms kept; `https://evil.example/x`, `http://`, a look-alike host, `aurelia.io/docsevil` and an embedded URL give none; an Aurelia link after another URL is found.
