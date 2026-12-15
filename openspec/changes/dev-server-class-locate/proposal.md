## Why

Two user reports from real branded Chrome with `dist/` loaded (2026-12-15, `user-bug-round-48.md`):

1. Open in editor for a component class says "Could not open the component class in your editor: Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build." even after a reload. The page was most likely the v2 fixture on a Vite dev server (5173, or the user's own `vite --port 4173`). Measured without the extension: the class text (`vm.constructor.toString().slice(0, 400)`) of `user-card` and `app` IS in `/src/components/user-card.ts` and `/src/app.ts` as the dev server serves them. So the code is there and the extension's lookup path fails somewhere: the hook's class text, `getResources()`, `text()`, or `byName` over the dev modules' inline source maps. The e2e fixtures serve built bundles, which is why the suite never saw it.
2. The Sources > Aurelia pane is about 180 px tall with its own scrollbar while the sidebar below it is empty. `src/devtools/devtools.ts` creates both sidebar panes and never calls `pane.setHeight()`, so Chrome keeps its fixed default.

Roadmap feature id: `dev-server-class-locate` (roadmap "Next: round 48", item 1). Dependencies: none.

## What Changes

- Reproduce bug 1 first: an e2e on the v2 fixture served by a Vite dev server on the spare port 4193 presses Open in editor for `user-card` and `app` (editor opener stubbed) and fails today. The step that fails is measured and fixed in shared code, so the panel, the Elements pane and the Sources pane all find the class.
- The Aurelia pane in Sources follows its content height in the stacked (wide) sidebar layout: the devtools page watches the pane content and calls `pane.setHeight()`, never below 200 px and never above the DevTools window height. The Elements pane is a tab that already fills the sidebar, so it is unchanged (measured, see design D3). Round 44 bug 5 (Bindables visible at the default height) stays fixed.
- No new permission, no new dependency, no manifest change, no pre-hook change.

Aurelia 1: the class lookup is version-independent; the v1 fixture is built by its own server and keeps passing the existing Open in editor e2e. The Sources pane height applies to both versions and is checked on both fixtures.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: component classes are found on an unbundled dev server.
- `sources-sidebar`: the pane height follows its content.

## Impact

- Bug 1: one of `src/sidebar/source-locator.ts`, `src/sidebar/sidebar-debug-host.ts` (`pageScripts`, `locateForEditor`), `src/shared/source-map.ts` or `src/hook/*` (`getComponentType`), decided by the reproduction. `e2e/playwright.config.ts` gets a dev-server project or web server on 4193 for the new spec only; the fixture `package.json` is not edited.
- Bug 2: `src/devtools/devtools.ts` (both `createSidebarPane` callbacks), the shared shell or the two pane entry points (`src/sidebar/main.ts`, `src/sources/main.ts`) for the height report.
- Tests: unit for the found step and for the height clamp and throttle; e2e for the dev-server lookup and the pane heights.
- Docs: guide and Antora (Open in editor on a dev server, the pane height), `openspec/specs`.
