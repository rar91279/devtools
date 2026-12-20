# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Important
- The project is a Chrome DevTools extension for inspecting Aurelia v1 and v2 applications.
- The extension has three surfaces: a top-level "Aurelia" DevTools panel (`panel.html`, `src/panel/`), a quick-inspector sidebar pane in the Elements panel (`sidebar.html`) and a read-only pane in the Sources sidebar (`sources.html`, `src/sources/`) that shows the last selected component at each pause; all are thin shells (`DevtoolsShell`) over the shared components in `src/sidebar/components/`
- The codebase uses Aurelia 2 for the sidebar UI and Vite for building the extension
- The extension scripts include detector, background, content script, and devtools sidebar creation
- Avoid complex expressions in the HTML templates and opt for getters in the ViewModel for clarity instead
- The project uses TypeScript, modern JavaScript features, and follows best practices for Chrome extensions
- Avoid using comments in code unless absolutely necessary; prefer clear and self-explanatory code
- Aurelia only observes what a template expression touches directly. State read inside a view-model method called from a template (for example `isSelected(node)` reading `this.selectedKey`) is not tracked, so either compare in the template (`node.key === selectedKey`), use keyed maps (`expandedIds[item.id]`), or expose a getter that reads the state itself
- New shared components must be registered in `src/sidebar/main.ts`, `src/panel/main.ts` and `src/sources/main.ts` (wherever they are used); the Vite plugin pairs `foo.ts` with `foo.html` (and `foo.css`) by convention
- Styling is plain CSS; colours are custom properties in `src/sidebar/tokens.css` (light on `:root`, dark only on `:root.dark`) and shared component styles live in `src/sidebar/styles/*.css`, imported in order by `src/sidebar/sidebar-app.css`; panel-only components pair their own `foo.css`, shared components never do (it would land in the shared chunk neither page links); layout breakpoints use container queries, never viewport media queries; the palette follows Chrome DevTools with the Aurelia magenta as the only accent. No Tailwind
- `bun run lint` fails on any ESLint warning; keep it at zero
- If you need to reference the Aurelia 2 codebase itself, you can find it at `~/Code/aurelia-core` or going back one level from the root of this repo and into `aurelia-core`.

## Development Commands

### Build & Development
- `bun run start` - Start development mode with file watching (Vite build --watch)
- `bun run build` - Production build (Vite)
- `bun run analyze` - Production build with bundle analyzer

### Testing & Quality
- `bun test` - Run the unit tests (bun test, happy-dom)
- `bun run lint` - Run both JS/TS and HTML linting
- `bun run lint:js` - ESLint for TypeScript/JavaScript files
- `bun run lint:html` - HTMLHint for HTML files

### Chrome Extension Development
- `bun run reload` - Open Chrome extension reload URL
- After code changes: reload the extension in `chrome://extensions` and reload developer tools

### Deployment & Release
- `./scripts/prepare-release.sh` - Interactive release preparation with quality checks
- `./scripts/generate-refresh-token.sh` - Generate Chrome Web Store API credentials
- **GitHub Workflows**: Automated Chrome Web Store deployment on release creation
- **Documentation**: See [docs/deployment.md](docs/deployment.md) for complete deployment guide

## Architecture Overview

This is a Chrome DevTools extension for inspecting Aurelia v1 and v2 applications. It adds a top-level **Aurelia** panel (`src/panel/`, tabs in `src/panel/tabs/`) and an **Elements panel sidebar pane** (`src/sidebar/`) for the selected element.

### Core Components

**Sidebar Application (`src/sidebar/`)**
- `main.ts` - Entry point that bootstraps the Aurelia 2 sidebar app
- `sidebar-app.ts` - Main ViewModel for the sidebar panel
- `sidebar-app.html` - Template for the sidebar UI
- `sidebar-app.css` - Ordered `@import`s of the shared component styles in `styles/` (one file per area: base, search, component tree, inspector, settings, …); the panel pulls it in through `src/panel/panel-app.css`
- `sidebar-debug-host.ts` - Communication layer between sidebar and inspected page; the only sidebar module that touches `chrome.*` APIs
- `format.ts` - Pure value formatting helpers (`formatValue`, `typeClass`, `flattenProperties`) shared by sidebar components
- `components/property-list.ts|html` - Reusable custom element rendering property rows with expansion, inline editing and copy

**Extension Scripts**
- `detector.ts` - Detects Aurelia v1 (`aurelia-composed`) and v2 (`au-started`) on web pages
- `background.ts` - Service worker that manages extension state and icon updates
- `contentscript.ts` - Content script that finds Aurelia instances in DOM (`$aurelia` property)
- `devtools.ts` - Creates the Aurelia panel and the Elements sidebar pane (`chrome.devtools.panels.elements.createSidebarPane()`), injects the page hook and registers the DevTools link handler (`link-handler.ts`)
- `prehook.ts` - MAIN-world `document_start` pre-hook (early app capture and Redux DevTools shim); must stay at or under 4096 bytes built
- `src/hook/` - Page-side devtools hook (`__AURELIA_DEVTOOLS_GLOBAL_HOOK__`), built as a self-contained IIFE (`build/hook.js`, via `vite build --mode hook`) and evaluated inside the inspected page. `install.ts` wires the modules (one per area: `tree.ts`, `debug-values.ts`, `leaks.ts`, `profiler.ts`, `router.ts`, `store.ts`, …) into the hook. Components are identified by per-instance ids (`aui-N`) resolved through a WeakRef registry, with definition-key DOM scan as fallback

### Communication Flow
The extension uses Chrome's message passing system:
1. Detector script identifies Aurelia version on page
2. Background script updates extension icon/popup based on detection
3. DevTools sidebar follows Chrome's element selection (`$0`)
4. SidebarDebugHost manages communication between sidebar and page content via `chrome.devtools.inspectedWindow.eval()`

### Sidebar Features
- **Element Selection Sync**: Automatically follows Chrome DevTools element selection
- **Component Inspection**: View bindables, properties, and custom attributes
- **Property Editing**: Inline editing with real-time updates
- **Expression Evaluation**: Execute expressions in component context
- **Enhanced Inspection**: Lifecycle hooks, computed properties, DI dependencies, routing info
- **Search**: Find components and properties across the page
- **Dark/Light Theme**: Matches Chrome DevTools theme automatically

### Key Files
- `manifest.json` - Chrome extension manifest (v3) with devtools_page configuration
- `vite.config.mjs` - Multi-entry Vite build configuration for all extension scripts
- `sidebar.html` - Entry point HTML file for the sidebar pane
- `panel.html` - Entry point HTML file for the Aurelia panel
- `src/panel/panel-app.ts` - Aurelia panel shell and its tab list
- `src/sidebar/devtools-shell.ts` - Detection, selection, theme and settings shared by both surfaces
- `src/sidebar/styles/` - Shared component styles, one file per area, imported in order by `sidebar-app.css`
- `src/sidebar/sidebar-debug-host.ts` - Core debugging interface and message handling
- `src/shared/` - Types and utilities shared between extension components
- `docs/user-guide.md`, `docs/antora/` - User guide and its illustrated Antora site; `docs/store/` - Chrome Web Store listing and images

### Testing Setup
- `bun test` (config in `bunfig.toml`); `tests/dom.ts` preloads a happy-dom DOM and `tests/setup.ts` is preloaded for the console spies and `chrome.*` mock. Import test APIs from `bun:test` (`mock`, `spyOn`, `jest.useFakeTimers()`); use `importFresh()` from `tests/helpers.ts` instead of `jest.resetModules()`
- Rendered component tests use `createFixture` from `@aurelia/testing` and `tasksSettled` from `@aurelia/runtime` to flush updates (see `tests/property-list.spec.ts`)
- Test setup file at `tests/setup.ts` provides the `chrome.*` mock
- Playwright e2e suite in `e2e/` loads the built extension against `e2e/fixtures/aurelia-app`; Chrome runs headless (`--headless=new`, real DevTools included) so it never takes focus. Set `HEADED=1` to watch the windows

### Build Output
Vite outputs to `dist/` directory:
- `build/sidebar.js`, `build/sidebar.css` - Sidebar pane application
- `build/panel.js`, `build/panel.css` - Aurelia panel application
- `build/sources.js` - Sources sidebar pane application (styles from `build/sidebar.css`)
- `build/detector.js`, `build/background.js`, `build/contentscript.js`, `build/devtools.js` - Extension scripts
- `build/devtools-shell-*.js`, `build/preferences-*.js` - Chunks shared by the panel and the sidebar
- `build/hook.js` - Page-side hook IIFE, fetched by the devtools page and evaluated in the inspected page
- `build/prehook.js` - MAIN-world `document_start` pre-hook content script (early app capture and Redux DevTools shim)
- `sidebar.html` - Sidebar pane HTML entry point
- `panel.html` - Aurelia panel HTML entry point
- `sources.html` - Sources sidebar pane HTML entry point
- `devtools/devtools.html`, `popups/`, `images/`, `manifest.json` - copied static assets
