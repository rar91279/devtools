> Outcome (round 74 QA): the Promise conversion was reverted in `e912b41e`. In Chromium 151 the Promise form of `inspectedWindow.eval` resolves the bare value and rejects a DevTools error without its `E_NOTFOUND` code, so the callback forms stay (spec requirement "Callback form of the DevTools APIs"). The minimum Chrome 151 and the removed Chrome 128 gate stay.

## Why

User decision of 2026-12-19 (round 74, item 4 of the user's list, built first): use the Promise forms that Chrome 151 gives `chrome.devtools.*` and raise `minimum_chrome_version` from 111 to 151 (the user chose "Raise to 151"). No behaviour change for anyone on Chrome 151 or later. This is the one approved manifest change of the round; no new permission.

Feature id: `chrome-151-promises` (round 74 item 1). Dependencies: none. It goes first because it touches the eval wrappers every later item calls through.

Checked at HEAD (`@types/chrome` 0.2.8, which marks each Promise form with its Chrome version):

- Promise since Chrome 151: `inspectedWindow.eval` (resolves `{ result, exceptionInfo }`), `inspectedWindow.getResources`, `Resource.getContent` (resolves `{ content, encoding }`), `network.getHAR`, `Request.getContent`.
- Promise only since Chrome 152: `panels.create`, `ExtensionSidebarPane` `createSidebarPane`, `setExpression`, `setObject`, `panels.openResource`. These stay callbacks; raising to 152 would also stop the e2e, whose Playwright Chromium is 151.0.7922.34 (ASK USER A1).
- No result to await: `inspectedWindow.reload`, `pane.setPage`, `setHeight`, the `on*` events.

Aurelia 1: the change sits in the DevTools page, the panel host and the shared resource reader; it works the same for Aurelia 1 and 2.

## What Changes

- `inspectedWindow.eval`, `getResources` and `getContent` are called in their Promise form at every site (`src/devtools/devtools.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/shared/open-resource.ts`). The internal helpers keep their callback shape, so the 130-odd callers do not change.
- `manifest.json` `minimum_chrome_version` "111" becomes "151".
- Version gates below 151 go: the Performance track setting's "Needs Chrome 128 or later." state (`isPerformanceTrackSupported`, `chromeMajorVersion`, the `performance-track-supported` binding), and the hook's `typeof WeakRef` / `typeof FinalizationRegistry` fallbacks (both always exist since Chrome 84; this frees 128 hook bytes for items 2 and 4).
- Docs that name the minimum Chrome say 151: README, user guide Install, Antora `index`, `docs/team/architecture.md`, `docs/team/workspaces-interop.md`; the "Chrome 123 or later" and "Chrome 128 or later" notes go from the guide and Antora `profiler` and `settings`. The store listing names no Chrome version; `docs/store/release-notes-2.0.0-rc.1.md` is history and stays.
- Small extra, only if a unit test confirms the cause first: the Sources pane "values at a pause" Aurelia 1 flake (a pause read that answers after the resume read leaves the old value).

## Capabilities

### Modified Capabilities
- `page-prehook`: minimum Chrome version 151.
- `devtools-panel`: Promise forms of the DevTools APIs (added).

### Removed
- `performance-track`: "Unsupported Chrome" (no Chrome below 151 can install the extension).

## Impact

`manifest.json`; `src/devtools/devtools.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/shared/open-resource.ts`, `src/sidebar/devtools-shell.ts`, `src/sidebar/components/settings-page.ts`, `src/panel/panel-app.html`, `src/sidebar/sidebar-app.html`, `src/hook/install.ts`, `src/hook/updates.ts`; `tests/setup.ts` (the eval mock answers both forms), `tests/devtools-panel.spec.ts`, `tests/sidebar-debug-host.spec.ts`, `tests/open-resource.spec.ts`, `tests/editor-open-located.spec.ts`, `tests/panel-app.spec.ts`, any spec reading `minimum_chrome_version`. Hook: -128 bytes. No new dependency or permission; pre-hook unchanged.
