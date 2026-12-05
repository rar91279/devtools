## Why

Open in Sources from an error, a Timeline row, a Messaging subscriber or any other stack site opens the bundle line (`assets/index-*.js`), even when the app ships source maps and even when the user connected the project folder in Sources > Workspace. `openSite` also ignores the `openResource` result, so a miss looks like a success. The user asked this round to prefer the workspace file, then the source-mapped file, then the bundle (`docs/team/workspaces-interop.md`, `docs/team/ux-audit-round-7.md` findings 1 and 3).

Roadmap feature id: `workspace-first-sources` (roadmap "Next: round 7", item 1; architecture §13 R7-1).
Dependencies: `component-source-navigation` (Open in Sources, `openSite`), `open-in-editor` (`SourceLocator`, `sourcePath`), `error-recording`, `timeline-tab-ui`, `messaging-tab` (stack sites).

## What Changes

- Stack sites open the **original** file first: the debug host maps the bundle position through the existing `SourceLocator` and calls `openResource(originalUrl, line, column)`. DevTools swaps in the workspace file by itself when a folder is connected and bound. On an error status it opens the bundle position; if that fails too, it says so.
- `openSite` reads the `openResource` callback argument (`{ isError: true, code }` means failure).
- Every site open announces what was opened: the original file, or compiled code with the reason.
- Inspector navigation errors keep their reason and give one next step plus a "Why?" link to the troubleshooting section.
- Open in Sources in the inspector header is disabled in advance when the hook cannot report the component class (removes the known limitation "Open in Sources stays enabled ...").
- New e2e spec `workspace-devtools.spec.ts` proves the workspace file wins (folder seeded into the temp profile) and that an error site opens `broken-widget.ts`, not the bundle.
- Aurelia 1: stack sites (v1 Messaging subscribers, errors) get the same order; v1 webpack maps use `webpack:///./src/...` URLs.

Out of scope: `file://` URLs in `openResource` (needs "Allow access to file URLs"), `setOpenResourceHandler`, links to Network, clickable stack frames (item 5 `cross-panel-links` builds on this), the editor root (item 2).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: MODIFIED "Navigation errors"; ADDED stack sites open the original first, outcome announcements, disabled Open when no class.

## Impact

- `src/sidebar/source-locator.ts` (`locate` also returns the resolved original `url`), `src/sidebar/sidebar-debug-host.ts` (`openSourceSite` returns `SiteOpenResult`, `openSite` reads the callback), `src/hook/overlay.ts` or wherever `definitionInfo` lives (`hasType`), `src/shared/types.ts` (`DefinitionInfo.hasType`, `SiteOpenResult`), `inspector-view.ts|html`, `timeline-tab.ts`, `messaging-tab.ts` (announce result).
- Tests: `tests/source-locator.spec.ts`, `tests/sidebar-debug-host.spec.ts`, inspector and tab specs; e2e `e2e/tests/workspace-devtools.spec.ts`; `e2e/helpers/devtools-cdp.ts` gains a `preferences` option for `launchWithDevTools`.
- Docs: user guide "Open in Sources", Antora `components.adoc`, `timeline.adoc`, `troubleshooting.adoc` (entry rewritten, known limitation removed).
- No new dependency, no manifest change.
