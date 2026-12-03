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

- **Dual Version Support**: Works with both Aurelia v1 and v2 applications
- **Component Discovery**: Automatically finds and displays all Aurelia components on the page
- **Interactive Property Inspector**: View and edit component properties, bindables, and custom attributes
- **Professional Interface**: Clean, modern design matching Chrome DevTools aesthetics
- **Real-time Updates**: Refresh functionality to re-scan components
- **Dark/Light Theme Support**: Adapts to Chrome DevTools theme preferences
 - **Elements Sidebar Integration**: Optional Aurelia sidebar in the Elements panel showing the selected node's Aurelia info
 - **Selection Sync**: Toggle to auto-sync the Aurelia panel selection with the Elements panel ($0). Includes a "Reveal in Elements" action

## Usage

Open Chrome DevTools on a page that runs Aurelia. The extension gives you two surfaces that share one inspector:

- **Aurelia panel** (top-level DevTools tab): a wide, tabbed view. The **Components** tab shows the component tree with search on the left and the inspector with a breadcrumb on the right; drag or focus the divider and use the arrow keys to resize it (Enter resets). **Timeline** and **Router** record page events and routes; **Services** and **Store** are described below. Below 720px the panes stack, below 400px the tabs collapse into a menu. Ctrl+[ and Ctrl+] switch tabs.
- **Elements sidebar** ("Aurelia" pane next to Styles): a quick inspector for the selected element (`$0`) with the picker, search and the follow-selection toggle. The **Open in Aurelia panel** link at the bottom switches to the panel and selects the same component (on Chrome versions without `panel.show()` it tells you to switch to the Aurelia tab).

Both surfaces have a settings gear (follow Elements selection, highlight on hover, theme Auto/Light/Dark). Settings are stored per browser profile and stay in sync between the panel and the sidebar.

### Services tab (Aurelia 2)

The **Services** tab shows the app's dependency injection containers: the root container of each app, then the containers of components that own registrations (for example through `dependencies`), nested by component ancestry. Each container lists its **own** registrations only, with lifetime (singleton, transient, instance, callback, alias, array) and origin (app, framework, resource). The App, Framework and Resources chips and the text filter narrow the list; the chips are remembered.

- A singleton shows ○ until something resolves it and ● afterwards. The tab re-reads the selected container every 2 seconds while it is visible, so instantiation shows up within 2 s.
- Selecting an instantiated singleton or an instance shows its **State** with the usual property list; values can be edited. The tool never resolves or creates a service: a singleton nobody used yet says "Not instantiated yet".
- **Show container** (Alt+S) in the Components inspector, or **Open in Services** under its available services, jumps to the component's nearest container.
- Origin is a heuristic: `au:` keys, non-Resolver registrations, names in `src/hook/framework-names.ts` and classes linked to those are framework; everything else is app. Regenerate the name list after an Aurelia upgrade with `bun scripts/gen-framework-names.ts` (needs the Aurelia sources in `tmp/aurelia`). Production bundles minify class names, so class keys show their minified names; interface keys keep their `friendlyName`.
- Aurelia 1 is not supported: the tab says "Not supported in this version".

### Store tab (Aurelia 2)

The **Store** tab shows `@aurelia/state` stores (Aurelia 2 only). Pick a store when the app has several; the log lists every action dispatched since DevTools attached, with its index and time, and the right pane shows the state after the selected action as a read-only tree.

- **Jump to state** (button, Enter or double-click on a row) sets the page to that row's state; **Reset** (Shift+R) restores the initial state. Rows after the current one stay in the log, so you can jump forward again. **Clear action log** (Ctrl/Cmd+K) only clears the tab.
- Time travel restores a JSON copy of the recorded state, as Redux DevTools does, so class instances, Maps and other non-JSON values come back as plain data.
- Actions dispatched before DevTools opened are not recorded; the log then starts with an `@attached` row holding the state at that moment.
- Time travel needs the extension's early page hook. On a page where it did not run (for example a tab opened before the extension was installed), the log still works but Jump and Reset are disabled. A Redux DevTools extension on the same page keeps receiving the app's own store connection.
- The log keeps as many actions as the Timeline buffer size (500 by default).
- Aurelia 1 and `aurelia-store` are not supported: the tab says "Not supported in this version".

### Binding expressions (Aurelia 1 & 2)
- Every bindable/property row now shows an `expr: ...` badge when the value comes from a binding; this works for both Aurelia 1 and 2.
- In the Inspector > Controller section you’ll see `bindings` (and `instructions` for v1) collections. Expand an item to inspect the binding record, including the original expression and, for member access, the resolved object so you can drill further.
- If you don’t see expressions, expand the selected component’s `Controller` > `bindings` entry; each binding/instruction item carries the expression even when the property is a computed object.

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
- `bun run test:e2e` - Build the extension and run the Playwright suite against the fixture app
- `bun run reload` - Open Chrome extension reload URL

### Development Workflow
1. Run `bun run start` to start development mode
2. Load the extension in Chrome (see Installation > Manual Installation)
3. Pin the Aurelia Extension in the toolbar to verify detection: "Aurelia 2 detected on this page."
4. Open Developer Tools, go to the Elements panel, and find the "Aurelia" sidebar pane
5. For code changes:
   - Reload the extension in `chrome://extensions`
   - Close and reopen Developer Tools (or Ctrl+R in the DevTools inspect window)
   - Refresh the target page if needed

## Event-Driven DevTools Panels

Extension authors can surface custom diagnostics by listening for (and dispatching) browser events. No registration helpers are required—just emit the right events from the inspected page.

### 1. Publish Data

Dispatch `aurelia-devtools-panel-data` with a detail payload whenever you have information to show. Each `id` becomes its own tab.

```ts
type DevtoolsPanelDetail = {
  id: string;
  label?: string;
  icon?: string; // emoji or short text (<=4 chars)
  description?: string;
  order?: number;
  summary?: string;
  sections?: Array<{
    title?: string;
    description?: string;
    rows?: Array<{ label?: string; value: unknown; format?: 'text' | 'code' | 'json'; hint?: string }>;
    table?: { columns?: string[]; rows?: unknown[][] };
  }>;
  data?: unknown;
  status?: 'ok' | 'empty' | 'error';
  error?: string;
};

window.addEventListener('aurelia-devtools-ready', () => {
  window.dispatchEvent(
    new CustomEvent<DevtoolsPanelDetail>('aurelia-devtools-panel-data', {
      detail: {
        id: 'aurelia-store',
        label: 'Store',
        icon: '🧠',
        summary: `Last action: ${window.store?.lastAction ?? 'n/a'}`,
        sections: [
          {
            title: 'State',
            rows: [{ label: 'snapshot', value: window.store?.state, format: 'json' }],
          },
        ],
        data: window.store,
      },
    })
  );
});
```

### 2. Refresh On Demand

When the DevTools user clicks the refresh button, the panel dispatches `aurelia-devtools:request-panel` with `{ id, context }`. Listen for that event to push updated data:

```ts
window.addEventListener('aurelia-devtools:request-panel', (event: CustomEvent<{ id: string; context: any }>) => {
  if (event.detail.id !== 'aurelia-store') return;
  const ctx = event.detail.context; // contains selection + Aurelia version info
  // recompute payload (maybe using ctx.selectedDomPath)
  window.dispatchEvent(new CustomEvent('aurelia-devtools-panel-data', { detail: buildStorePayload(ctx) }));
});
```

### 3. Track Selection Changes

DevTools emits `aurelia-devtools:selection-changed` with the same context object whenever the inspected component changes. Use it to correlate diagnostics with the current view-model:

```ts
window.addEventListener('aurelia-devtools:selection-changed', (event: CustomEvent<any>) => {
  const { selectedComponentId, selectedDomPath } = event.detail;
  // optional: update internal state or eagerly re-publish panel data
});
```

### 4. Clean Up

If your panel should disappear, dispatch `aurelia-devtools-panel-remove` with `{ id }`.

This event-first approach keeps the surface area tiny (just listen and dispatch) while still giving DevTools everything it needs to render a rich tab per integration.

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
- V1 and V2 feature parity is still in development
- Some advanced Aurelia features may not be fully supported yet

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
