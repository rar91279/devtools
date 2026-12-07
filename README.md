# Aurelia DevTools

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-22%2B-green.svg)](https://nodejs.org)
[![Chrome Extension](https://img.shields.io/badge/chrome-extension-blue.svg)](https://developer.chrome.com/docs/extensions/)
[![TypeScript](https://img.shields.io/badge/typescript-6.0-blue.svg)](https://www.typescriptlang.org/)
[![Aurelia](https://img.shields.io/badge/aurelia-v1%20%7C%20v2-purple.svg)](https://aurelia.io/)

## WIP

This project is a work in progress. The current version is not yet available on the Chrome Web Store. Please check back later for updates.

----

A browser extension for debugging Aurelia 1 and 2 applications. It adds a top-level **Aurelia** panel to Chrome DevTools and a quick inspector pane in the Elements panel.

## Features

- **Aurelia panel** with six tabs: Components, Timeline, Router, Services, Store and Messaging
- **Component tree** built from Aurelia controllers, including custom attributes, template controllers, containerless and shadow-DOM components; it updates as the page changes and has in-place search
- **Inspector** for bindables, properties, controller, custom attributes, lifecycle hooks, computed properties, DI, route, slots and template bindings, with live values, inline editing and an Evaluate box
- **Highlight, picker and reveal**: page overlay on hover, click-to-pick (Alt+P), Reveal in Elements (Alt+E) and Open in Sources (Alt+O)
- **Console references**: the last five selected components as `$au0`..`$au4` in the Console, and Log to console (Alt+L) for components and values
- **Watch and Break on change**: log every change of a property to the Console (W) or pause the debugger right after it changes (B)
- **Reactivity** section: which properties and getters the component's bindings, watchers and getters read
- **Flash components on update** (Alt+U): outlines components whose template updates the DOM and counts updates in the tree
- **Performance panel track**: an Aurelia track group (events, components, router, store, messages) in Chrome Performance recordings (Chrome 128+)
- **Timeline** of DOM events, event-bus messages, lifecycle activation and navigation
- **Router**: current route, route tree with search, full paths, config and hooks, Open in Sources, navigation history and a Navigate field
- **Services**: DI containers and their registrations, with service state
- **Store**: action log and time travel for `@aurelia/state`
- **Messaging**: who listens on each event aggregator channel, message type and binding signal, with Open in Sources, Select component, Log to console and Dispatch signal
- **Elements sidebar pane** for the selected element, with follow-selection and an "Open in Aurelia panel" link
- **Dark and light themes** following DevTools
- **Aurelia 1 and 2**: every tab works on both; see [Aurelia 1 differences](docs/user-guide.md#aurelia-1-differences)

## Usage

The [user guide](docs/user-guide.md) covers every tab, setting and shortcut. The same guide with screenshots is an Antora site in [docs/antora](docs/antora); preview it with `antora-tools watch docs/antora/antora-playbook.yml` (see [docs/antora/README.md](docs/antora/README.md)). In short:

Open Chrome DevTools on a page that runs Aurelia. The extension gives you two surfaces that share one inspector:

- **Aurelia panel** (top-level DevTools tab): a wide, tabbed view. The **Components** tab shows the component tree with search on the left and the inspector with a breadcrumb on the right; drag or focus the divider and use the arrow keys to resize it (Enter resets). **Timeline** and **Router** record page events and routes; **Services** and **Store** are described below; **Messaging** lists who listens on each event aggregator channel, message type and binding signal. Below 720px the panes stack, below 400px the tabs collapse into a menu. Ctrl+[ and Ctrl+] switch tabs.
- **Elements sidebar** ("Aurelia" pane next to Styles): a quick inspector for the selected element (`$0`) with the picker, search and the follow-selection toggle. The **Open in Aurelia panel** link at the bottom switches to the panel and selects the same component (on Chrome versions without `panel.show()` it tells you to switch to the Aurelia tab).

Both surfaces have a settings gear (follow Elements selection, highlight on hover, flash components on update, show Aurelia in the Performance panel); the theme follows DevTools. Settings are stored per browser profile and stay in sync between the panel and the sidebar.

### Services tab

The **Services** tab shows the app's dependency injection containers: the root container of each app, then the containers of components that own registrations (for example through `dependencies`), nested by component ancestry. Each container lists its **own** registrations only, with lifetime (singleton, transient, instance, callback, alias, array) and origin (app, framework, resource). The App, Framework and Resources chips and the text filter narrow the list; the chips are remembered.

- A singleton shows ○ until something resolves it and ● afterwards. The tab re-reads the selected container every 2 seconds while it is visible, so instantiation shows up within 2 s.
- Selecting an instantiated singleton or an instance shows its **State** with the usual property list; values can be edited. The tool never resolves or creates a service: a singleton nobody used yet says "Not instantiated yet".
- **Show container** (Alt+S) in the Components inspector, or **Open in Services** under its available services, jumps to the component's nearest container.
- Origin is a heuristic: `au:` keys, non-Resolver registrations, names in `src/hook/framework-names.ts` and classes linked to those are framework; everything else is app. Regenerate the name list after an Aurelia upgrade with `bun scripts/gen-framework-names.ts` (needs the Aurelia sources in `tmp/aurelia`). Production bundles minify class names, so class keys show their minified names; interface keys keep their `friendlyName`.
- Aurelia 1 is supported: the root container and the containers of custom elements with app registrations, routed and containerless ones included.

### Store tab

The **Store** tab shows `@aurelia/state` stores, and the `aurelia-store` store on Aurelia 1. Pick a store when the app has several; the log lists every action dispatched since DevTools attached, with its index and time, and the right pane shows the state after the selected action as a read-only tree.

- **Jump to state** (button, Enter or double-click on a row) sets the page to that row's state; **Reset** (Shift+R) restores the initial state. Rows after the current one stay in the log, so you can jump forward again. **Clear action log** (Ctrl/Cmd+L) only clears the tab.
- Time travel restores a JSON copy of the recorded state, as Redux DevTools does, so class instances, Maps and other non-JSON values come back as plain data.
- Actions dispatched before DevTools opened are not recorded; the log then starts with an `@attached` row holding the state at that moment.
- Time travel needs the extension's early page hook. On a page where it did not run (for example a tab opened before the extension was installed), the log still works but Jump and Reset are disabled. A Redux DevTools extension on the same page keeps receiving the app's own store connection.
- The log keeps as many actions as the Timeline buffer size (500 by default).
- Aurelia 1 `aurelia-store` is supported: the `default` store, its state, the action log and Jump to state.

### Binding expressions (Aurelia 1 & 2)
- The inspector's **Template** section lists the component's bindings (kind, target, mode and expression; click a row for its current value) and its template controllers.
- The **Controller** section has the raw `bindings` collection (and `instructions` for v1). Expand an item to inspect the binding record.

## Opting Out Of DevTools

If you need to prevent the Aurelia DevTools from inspecting your application (v1 or v2), set any of the following **before** Aurelia bootstraps:

- `window.__AURELIA_DEVTOOLS_DISABLED__ = true;` (aliases: `window.__AURELIA_DEVTOOLS_DISABLE__`, `window.AURELIA_DEVTOOLS_DISABLE`)
- `<meta name="aurelia-devtools" content="disable">`
- `data-aurelia-devtools="disable"` on the `<html>` element

When present, the extension will skip installing hooks, ignore detection events, and the DevTools panel will display “Aurelia DevTools disabled.”

The extension's page hook starts at `document_start`, before your markup is parsed, so it can only see the meta tag and the `<html>` attribute once the document is parsed. On an opted-out page `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` therefore exists briefly and is removed at `DOMContentLoaded`, or at the first `au-started` if that comes earlier.

## Installation

### From Chrome Web Store
*Coming soon...*

### Manual Installation (Development)
Requires Chrome 111 or newer (the page hook runs as a main-world content script).

1. Clone this repository: `git clone https://github.com/aurelia/devtools.git`
2. Run `bun install` to install dependencies
3. Run `bun run build` to build the extension
4. Follow [Chrome's extension loading guide](https://developer.chrome.com/docs/extensions/mv3/getstarted/#manifest):
   - Open `chrome://extensions`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the `dist` folder

## Development

### Prerequisites
Bun 1.4 or newer (package manager, script runner and unit tests) and Node.js 22.12 or newer (see `.nvmrc`).

### Build Commands
- `bun run start` - Development mode with file watching (Vite build --watch)
- `bun run build` - Production build
- `bun run analyze` - Production build with bundle analyzer (vite-bundle-analyzer)
- `bun run lint` - Run ESLint (zero warnings allowed), HTMLHint and the TypeScript typecheck
- `bun run typecheck` - Run the TypeScript compiler without emitting
- `bun run test` - Run the unit tests with `bun test`
- `bun run test:watch` - Run the unit tests in watch mode
- `bun run e2e:fixture:install` - Install the e2e fixture app's dependencies (once, before the first e2e run)
- `bun run test:e2e` - Build the extension and run the Playwright suite against the fixture app (`test:e2e:headed`, `test:e2e:debug` and `test:e2e:ui` for the other Playwright modes)
- `bun run e2e:soak` - Opt-in soak check: ten minutes (`SOAK_MINUTES`) of a busy fixture page with the panel recording; checks the panel still answers and every buffer stays at its cap. Run at each round's QA, not part of `test:e2e`
- `bun run reload` - Open Chrome extension reload URL

### Development Workflow
1. Run `bun run start` to start development mode
2. Load the extension in Chrome (see Installation > Manual Installation)
3. Pin the Aurelia Extension in the toolbar to verify detection: "Aurelia 2 detected on this page."
4. Open Developer Tools and select the "Aurelia" panel, or the "Aurelia" pane in the Elements panel
5. For code changes:
   - Reload the extension in `chrome://extensions`
   - Close and reopen Developer Tools (or Ctrl+R in the DevTools inspect window)
   - Refresh the target page if needed

## Event-Driven DevTools Panels

The page hook still accepts the `aurelia-devtools-panel-data`, `aurelia-devtools-panel-remove` and `aurelia-devtools-panel-clear` window events and dispatches `aurelia-devtools-ready`, but the current panel does not render custom panels from them, and it does not dispatch `aurelia-devtools:request-panel` or `aurelia-devtools:selection-changed`.

### Troubleshooting Development Issues
- If you encounter "File not found" errors:
  1. Right-click in the panel/popup
  2. Select "Inspect"
  3. Check the console for error details
- If the "Aurelia" tab doesn't appear, try refreshing the target page
- Clear any extension errors in the `chrome://extensions` page

## Architecture

### Core Components
- **Sidebar Application** (`src/sidebar/`) - Aurelia 2 app rendering the Elements panel sidebar, plus the shared components and shell logic
- **Panel Application** (`src/panel/`) - Aurelia 2 app rendering the top-level Aurelia panel
- **Extension Scripts**:
  - `detector.ts` - Detects Aurelia versions on web pages
  - `background.ts` - Service worker managing extension state
  - `contentscript.ts` - Finds Aurelia instances in DOM
  - `devtools.js` - Creates the Aurelia panel and the Elements sidebar pane

### Build System
- **Vite** - Modern build tool
- **TypeScript** - Type safety and modern JavaScript features
- **Aurelia 2** - Framework for the sidebar UI itself

### File Structure
```
src/
├── sidebar/                # Sidebar application
│   ├── main.ts             # Entry point
│   ├── sidebar-app.ts      # Main ViewModel
│   ├── sidebar-app.html    # Template
│   ├── tokens.css          # Design tokens (light and dark)
│   ├── sidebar-app.css     # Shared component styles (matches Chrome DevTools)
│   ├── devtools-shell.ts   # Detection, selection, theme and settings shared by both surfaces
│   ├── sidebar-debug-host.ts # Communication layer with the inspected page
│   ├── format.ts           # Value formatting helpers shared by the sidebar components
│   └── components/         # Shared elements (inspector-view, property-list, state-notice, tab-bar, split-pane, settings-popover, component-search)
├── panel/                  # Aurelia panel (panel-app, tabs/)
├── hook/                   # Page-side hook evaluated inside the inspected page
├── background/             # Service worker
├── contentscript/          # Page content interaction
├── detector/               # Aurelia version detection
├── devtools/               # Panel and sidebar pane creation
├── shared/                 # Common types and utilities
└── popups/                 # Extension popup pages
```

## Technology Stack

- **Frontend**: Aurelia 2 (release candidate), TypeScript 6, plain CSS with custom properties
- **Build**: Vite, Rollup
- **Linting**: ESLint, HTMLHint
- **Extension**: Chrome Extension Manifest v3

## Current Limitations

- Map and Set changes don't live update automatically
- Aurelia 1 differs in a few points (no Activations, `@computedFrom` getters only); see the [user guide](docs/user-guide.md#aurelia-1-differences)
- More known limitations are listed in the [user guide](docs/user-guide.md#known-limitations)

## Release Process

### Automated Deployment

The project uses GitHub Actions for automated Chrome Web Store deployment:

1. **Prepare Release** (Manual Workflow):
   ```bash
   # Local preparation
   ./scripts/prepare-release.sh
   
   # Or use GitHub workflow:
   # Go to Actions > "Prepare Release" > Run workflow
   ```

2. **Create GitHub Release**:
   - Tag format: `v1.2.3` (semantic versioning)
   - Triggers automatic Chrome Web Store deployment
   - Includes conventional commit changelog generation

3. **Chrome Web Store**:
   - Extension automatically uploaded and published
   - Review process typically takes 1-3 business days

### Version Management

We follow [semantic versioning](https://semver.org/) with conventional commits:

- **MAJOR** (2.0.0): Breaking changes (`feat!:`, `fix!:`)
- **MINOR** (1.1.0): New features (`feat(scope): description`)  
- **PATCH** (1.0.1): Bug fixes (`fix(scope): description`)

### Commit Message Format

Use conventional commits for automatic changelog generation:

```bash
feat(inspector): add property editing functionality
fix(detector): improve aurelia v2 detection reliability
docs(readme): update installation instructions
style(devtools): remove emoji from panel title
refactor(debug): improve property update handling
test(components): add unit tests for property-view
chore(deps): update aurelia to v2.0.0-beta.25
```

### Release Workflow

```bash
# 1. Prepare release (runs tests, builds, shows changelog)
./scripts/prepare-release.sh

# 2. Create GitHub release
git tag v1.2.3
git push origin v1.2.3

# 3. Create release on GitHub.com with tag v1.2.3
# 4. Deployment happens automatically via GitHub Actions
```

### Required GitHub Secrets

For automated deployment, configure these repository secrets:

- `CHROME_EXTENSION_ID` - Extension ID from Chrome Web Store
- `CHROME_CLIENT_ID` - Google OAuth Client ID  
- `CHROME_CLIENT_SECRET` - Google OAuth Client Secret
- `CHROME_REFRESH_TOKEN` - Generated refresh token

See [deployment documentation](docs/deployment.md) for detailed setup instructions.

## Contributing

### Development Workflow

1. **Clone and setup**:
   ```bash
   git clone https://github.com/aurelia/devtools.git
   cd devtools
   bun install
   ```

2. **Development**:
   ```bash
   bun run start  # Watch mode
   # Load extension in Chrome, make changes, reload extension
   ```

3. **Quality checks**:
   ```bash
   bun run lint   # Code quality
   bun test       # Unit tests
   bun run build  # Production build
   ```

4. **Conventional commits**:
   ```bash
   git commit -m "feat(scope): add new feature"
   git commit -m "fix(scope): resolve bug"
   ```

### Submitting Changes

- ✅ Use conventional commit format
- ✅ Ensure all tests pass: `bun test`
- ✅ Run linting: `bun run lint` 
- ✅ Build successfully: `bun run build`
- ✅ Follow existing code style and patterns

### Development Notes
- The extension uses Chrome's message passing for communication
- DevTools panel runs in an isolated context with limited APIs
- Both source and built files should be committed for distribution

## Credits

This extension is based on the original work by Brandon Seydel from the [aurelia-inspector](https://github.com/brandonseydel/aurelia-inspector) repository.

## License

MIT
