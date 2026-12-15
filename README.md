# Aurelia DevTools

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-22%2B-green.svg)](https://nodejs.org)
[![Chrome Extension](https://img.shields.io/badge/chrome-extension-blue.svg)](https://developer.chrome.com/docs/extensions/)
[![TypeScript](https://img.shields.io/badge/typescript-6.0-blue.svg)](https://www.typescriptlang.org/)
[![Aurelia](https://img.shields.io/badge/aurelia-v1%20%7C%20v2-purple.svg)](https://aurelia.io/)

Release candidate: 2.0.0-rc.1. Not yet on the Chrome Web Store; install it from a local build (see [Installation](#installation)).

----

A browser extension for debugging Aurelia 1 and 2 applications. It adds a top-level **Aurelia** panel to Chrome DevTools and a quick inspector pane in the Elements panel.

## Features

The **Aurelia panel** has these tabs, in this order:

- **Components**: the component tree built from Aurelia controllers (custom attributes, template controllers, containerless and shadow-DOM components included), with search, and the inspector for bindables, properties, lifecycle hooks, computed properties, reactivity, scope chain, DI, route, slots and template bindings, with live values, inline editing, Evaluate, and Open in sources or in your editor
- **Timeline**: DOM events, event-bus messages, lifecycle activation, navigations, errors and warnings over time
- **Profiler**: how long components take to activate, deactivate and update while recording, with a waterfall, a ranked list, slow interactions, saved profiles and compare
- **Memory**: exact counts of components, bindings, DOM nodes and listeners, snapshot by snapshot, and Check for leaks
- **Router**: current route, route tree with search, config and hooks, navigation history and a Navigate field
- **Services**: DI containers and their registrations, with service state
- **Store**: action log, state diff and time travel for `@aurelia/state` and `aurelia-store`
- **Messaging**: event aggregator messages and who listens on each channel, message type and binding signal
- **Plugins**: panels added by Aurelia plugins (i18n, dialog, validation) and by the app, shown once a plugin registers one

Also:

- **Elements pane**: the same inspector for the element selected in Elements, with follow-selection and an "Open in Aurelia panel" link
- **Performance panel track**: an Aurelia track group (events, components, router, store, messages) in Chrome Performance recordings (Chrome 128+)
- **Console references**: the last five selected components as `$au0`..`$au4`, Log to console (Alt+L) and `inspectAurelia($0)`
- **Aurelia 1 and 2**: every tab works on both; see [Aurelia 1 differences](docs/user-guide.md#aurelia-1-differences)

The extension follows the DevTools light or dark theme.

## Usage

The [user guide](docs/user-guide.md) covers every tab, setting and shortcut. The same guide with screenshots is an Antora site in [docs/antora](docs/antora); preview it with `antora-tools watch docs/antora/antora-playbook.yml` (see [docs/antora/README.md](docs/antora/README.md)). In short:

Open Chrome DevTools on a page that runs Aurelia. The extension gives you two surfaces that share one inspector:

- **Aurelia panel** (top-level DevTools tab): the tabs above. Alt+[ and Alt+] switch tabs (Alt+Ü and Alt++ on a German keyboard); ? lists every shortcut.
- **Elements pane** ("Aurelia" pane next to Styles): a quick inspector for the selected element (`$0`) with the picker, search and the follow-selection toggle. **Open in Aurelia panel** at the bottom switches to the panel and selects the same component.

Both surfaces have a settings gear. Settings are stored per browser profile and stay in sync between the panel and the pane.

## Opting Out Of DevTools

If you need to prevent the Aurelia DevTools from inspecting your application (v1 or v2), set any of the following **before** Aurelia bootstraps:

- `window.__AURELIA_DEVTOOLS_DISABLED__ = true;` (aliases: `window.__AURELIA_DEVTOOLS_DISABLE__`, `window.AURELIA_DEVTOOLS_DISABLE`)
- `<meta name="aurelia-devtools" content="disable">`
- `data-aurelia-devtools="disable"` on the `<html>` element

When present, the extension skips installing hooks, ignores detection events, and DevTools shows "Aurelia DevTools is disabled on this page".

The extension's page hook starts at `document_start`, before your markup is parsed, so it can only see the meta tag and the `<html>` attribute once the document is parsed. On an opted-out page `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` therefore exists briefly and is removed at `DOMContentLoaded`, or at the first `au-started` if that comes earlier.

## Installation

### From Chrome Web Store
Not yet: the release candidate is installed from a local build.

### Manual Installation (Development)
Requires Chrome 111 or newer (the page hook runs as a main-world content script).

1. Clone this repository: `git clone https://github.com/aurelia/devtools.git`
2. Run `bun install` to install dependencies
3. Run `bun run build` to build the extension
4. Follow [Chrome's extension loading guide](https://developer.chrome.com/docs/extensions/mv3/getstarted/#manifest):
   - Open `chrome://extensions`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the `dist` folder

What the extension reads and sends is in the [privacy policy](PRIVACY_POLICY.md).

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

### Plugin API

Plugins and apps add panels to the Plugins tab and sections to the inspector with the `aurelia-devtools-plugin-register` window event; the older `aurelia-devtools-panel-data`, `aurelia-devtools-panel-remove` and `aurelia-devtools-panel-clear` events still show static panels. See [Plugin API (experimental)](docs/user-guide.md#plugin-api-experimental).

### Troubleshooting Development Issues
- If you encounter "File not found" errors:
  1. Right-click in the panel/popup
  2. Select "Inspect"
  3. Check the console for error details
- If the "Aurelia" tab doesn't appear, try refreshing the target page
- Clear any extension errors in the `chrome://extensions` page

## Architecture

### Core Components
- **Sidebar Application** (`src/sidebar/`) - Aurelia 2 app rendering the Elements panel pane, plus the shared components and shell logic
- **Panel Application** (`src/panel/`) - Aurelia 2 app rendering the top-level Aurelia panel
- **Extension Scripts**:
  - `detector.ts` - Detects Aurelia versions on web pages
  - `background.ts` - Service worker managing extension state
  - `contentscript.ts` - Finds Aurelia instances in DOM
  - `prehook.ts` - Early page hook at `document_start` (app capture and the Redux DevTools shim)
  - `devtools.ts` - Creates the Aurelia panel and the Elements pane and injects the page hook

### Build System
- **Vite** - Modern build tool
- **TypeScript** - Type safety and modern JavaScript features
- **Aurelia 2** - Framework for the extension UI itself

### File Structure
```
src/
├── sidebar/                # Elements pane application and shared UI
│   ├── main.ts             # Entry point
│   ├── sidebar-app.ts      # Main ViewModel
│   ├── sidebar-app.html    # Template
│   ├── tokens.css          # Design tokens (light and dark)
│   ├── sidebar-app.css     # Ordered imports of the shared styles in styles/
│   ├── styles/             # Shared component styles, one file per area
│   ├── devtools-shell.ts   # Detection, selection, theme and settings shared by both surfaces
│   ├── sidebar-debug-host.ts # Communication layer with the inspected page
│   ├── format.ts           # Value formatting helpers shared by the components
│   └── components/         # Shared elements (inspector-view, property-list, settings-page, tab-bar, split-pane, …)
├── panel/                  # Aurelia panel (panel-app, tabs/)
├── hook/                   # Page-side hook evaluated inside the inspected page
├── prehook/                # document_start pre-hook content script
├── background/             # Service worker
├── contentscript/          # Page content interaction
├── detector/               # Aurelia version detection
├── devtools/               # Panel and pane creation, link handler
├── shared/                 # Common types and utilities
└── popups/                 # Extension popup pages
```

## Technology Stack

- **Frontend**: Aurelia 2 (release candidate), TypeScript 6, plain CSS with custom properties
- **Build**: Vite, Rollup
- **Linting**: ESLint, HTMLHint
- **Extension**: Chrome Extension Manifest v3

## Current Limitations

See [Known limitations](docs/user-guide.md#known-limitations) and [Aurelia 1 differences](docs/user-guide.md#aurelia-1-differences) in the user guide.

## Release Process

### Automated Deployment

The project uses GitHub Actions for Chrome Web Store deployment:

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
   - Release text: [CHANGELOG.md](CHANGELOG.md) and the short list in `docs/store/release-notes-<version>.md` (see [Release notes](docs/deployment.md#release-notes))

3. **Chrome Web Store**:
   - Extension automatically uploaded and published
   - Review process typically takes 1-3 business days

### Pre-releases

Release candidates are versioned `X.Y.Z-rc.N`: `package.json` holds the full version, `manifest.json` keeps the numeric `version` and gets `version_name` (`scripts/set-version.mjs` writes both). Tag them `vX.Y.Z-rc.N` and mark the GitHub release as a pre-release; the store workflow skips pre-releases, so build and zip them locally. See [Pre-releases](docs/deployment.md#pre-releases).

### Version Management

We follow [semantic versioning](https://semver.org/) with conventional commits:

- **MAJOR** (2.0.0): Breaking changes (`feat!:`, `fix!:`)
- **MINOR** (1.1.0): New features (`feat(scope): description`)
- **PATCH** (1.0.1): Bug fixes (`fix(scope): description`)

### Commit Message Format

Use conventional commits; the release script lists them as a reminder when you write CHANGELOG.md:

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
# 1. Prepare release (runs tests, builds, lists the commits for CHANGELOG.md)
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

See [deployment documentation](docs/deployment.md) for detailed setup instructions. The store listing texts and images are in [docs/store](docs/store/listing.md).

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

- Use conventional commit format
- Ensure all tests pass: `bun test`
- Run linting: `bun run lint`
- Build successfully: `bun run build`
- Follow existing code style and patterns

### Development Notes
- The extension uses Chrome's message passing for communication
- DevTools panel runs in an isolated context with limited APIs
- `dist/` is build output and is not committed

## Credits

This extension is based on the original work by Brandon Seydel from the [aurelia-inspector](https://github.com/brandonseydel/aurelia-inspector) repository.

## License

MIT
