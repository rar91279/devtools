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

(filled during the build)
