## Why

A read-only audit (2026-12-13, group C) found places where a page or another tab can reach the extension's DevTools code:
- Audit 3: the detection listener in `src/devtools/devtools.ts` (`chrome.runtime.onMessage`) accepts a detection message from any tab's top frame, so another tab can flip the inspected tab's detection state.
- Audit 4: the legacy property-change relay is dead (the hook sends `{componentKey, propertyName, newValue}`, the relay reads `changes`/`snapshot`) and spoofable from any tab. Its parts: the property-change and tree-change forwarders in `src/contentscript/contentscript.ts`, the listener in `src/sidebar/devtools-shell.ts`, `tryEventDrivenWatching`/`useEventDrivenWatching` and the detach eval in `src/sidebar/sidebar-debug-host.ts`, `createPropertyWatchers` and `emitDevtoolsEvent` in `src/hook/property-watchers.ts` and their wiring in `install.ts`. Watching already falls back to polling and the stream.
- Audit 7: `manifest.json` `web_accessible_resources` exposes `devtools/devtools.html`, `sidebar.html` and `panel.html` to every site. DevTools pages do not need it; the user approved removing it.
- Audit 10: the Timeline error "Docs" link takes any URL found in an error message (`src/hook/errors.ts` `DOCS_URL`), so a page can put any link there.
- Audit 16: `updateDetectionState(version)` splices the page-reported version into an eval string (`devtools.ts`).

Roadmap feature id: `audit-trust-boundaries` (roadmap "Next: round 37", item 3). Dependencies: none.

## What Changes

- The detection listener accepts only messages from the inspected tab (`sender.tab.id === chrome.devtools.inspectedWindow.tabId`).
- The legacy relay and its hook side are deleted; `serializePropertyValue` moves to the module that still uses it. Watching uses polling and the stream only.
- `web_accessible_resources` is removed from `manifest.json`; the spec line and `docs/team/architecture.md` follow. Every surface still loads (e2e).
- The Docs link accepts only the Aurelia docs hosts that Aurelia 1 and 2 error messages use (checked first).
- The version spliced into the eval is `1`, `2` or `null`, never page text.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `aurelia-detection`: detection only from the inspected tab; version spliced as a number.
- `devtools-panel`: the panel page is not listed in `web_accessible_resources`.
- `timeline-tab-ui`: the Docs link points only at Aurelia docs.

## Impact

`manifest.json` (removes a block; no permission added), `src/devtools/devtools.ts`, `src/contentscript/contentscript.ts`, `src/sidebar/devtools-shell.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/hook/property-watchers.ts`, `src/hook/install.ts`, `src/hook/errors.ts`, their unit specs, `docs/team/architecture.md`, the release-packaging checks if they list the manifest keys. Pre-hook unchanged (at most 3840 bytes). No dependency change.
