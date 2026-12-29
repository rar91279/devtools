# Aurelia DevTools

**Unofficial - original by Aurelia Team**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-22%2B-green.svg)](https://nodejs.org)
[![Chrome Extension](https://img.shields.io/badge/chrome-extension-blue.svg)](https://developer.chrome.com/docs/extensions/)
[![TypeScript](https://img.shields.io/badge/typescript-6.0-blue.svg)](https://www.typescriptlang.org/)
[![Aurelia](https://img.shields.io/badge/aurelia-v1%20%7C%20v2-purple.svg)](https://aurelia.io/)

> [!IMPORTANT]
> This project is an unofficial fork of the original [Aurelia DevTools](https://github.com/aurelia/devtools) made by the Aurelia team. The fork is not made by the Aurelia team and is not part of the Aurelia project. Apart from starting as a fork, it has no relationship with the Aurelia team or its products, and they do not endorse or support it.
> The Aurelia name, logo, designs and other Aurelia marks belong to the Aurelia team or whoever else holds the rights to them. The extension shows the Aurelia logo only to name the framework it was made for. The extension code is under the [MIT License](LICENSE).

Release candidate: 2.0.0-rc.5. Not yet on the Chrome Web Store; install it from a local build (see [Installation](#installation)).

----

A browser extension for debugging Aurelia 1 and 2 applications. It adds a top-level **Aurelia** panel to Chrome DevTools, a quick inspector pane in the Elements panel and a read-only pane in the Sources panel.

New here? Start with the [5-minute introduction](docs/user-guide.md#5-minute-introduction) ([with screenshots](https://rar91279.github.io/devtools/aurelia-devtools/2.0/quick-start.html)).

## Features

- **Aurelia panel**: Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router, Store, i18n, Validation, Plugins and Problems (the last six only when the page has them); the [user guide](https://rar91279.github.io/devtools/) describes each tab
- **Elements pane**: the same inspector for the element selected in Elements
- **Sources pane**: at a debugger pause, the component the paused code belongs to, or else the last selected one
- **Performance panel track**: an Aurelia track group in Chrome Performance recordings
- **Console references**: `$au0`..`$au4`, Log to console (Alt+L) and `inspectAurelia($0)`
- **Agent tools (experimental)**: ten `aurelia_*` tools for AI agents that drive Chrome through chrome-devtools-mcp; see [Agent tools](https://rar91279.github.io/devtools/aurelia-devtools/2.0/agent-tools.html) for the set-up, a text for the `AGENTS.md` of your app and a skill
- **Aurelia 1 and 2**: every tab works on both; see [Aurelia 1 differences](https://rar91279.github.io/devtools/aurelia-devtools/2.0/aurelia-1.html)

The extension follows the DevTools light or dark theme.

## Usage

The [user guide](https://rar91279.github.io/devtools/) covers every tab, setting and shortcut, with screenshots; [docs/user-guide.md](docs/user-guide.md) is the short start. The guide is an Antora site in [docs/antora](docs/antora); preview it with `antora-tools watch docs/antora/antora-playbook.yml` (see [docs/antora/README.md](docs/antora/README.md)). In short:

Open Chrome DevTools on a page that runs Aurelia. The extension gives you three surfaces that share one inspector:

- **Aurelia panel** (top-level DevTools tab): the tabs above. Alt+[ and Alt+] switch tabs (Alt+Ü and Alt++ on a German keyboard); ? lists every shortcut.
- **Elements pane** ("Aurelia" pane next to Styles): a quick inspector for the selected element (`$0`) with the picker, search and the follow-selection toggle.
- **Sources pane** ("Aurelia" pane in the Sources sidebar): at each debugger pause, the component whose method is paused ("Paused in <name>"), or else the last selected one ("Last selected"); read only.

The panel and the Elements pane have a settings gear. Settings are stored per browser profile and stay in sync between the panel and the pane.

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
Requires Chrome 151 or newer.

1. Clone this repository: `git clone https://github.com/rar91279/devtools.git`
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
- `bun run build` - Production build; prints the size, the bar and the bytes left of `hook.js`, `hook-plugins.js`, `hook-agents.js` and `prehook.js`
- `bun run lint` - Run ESLint (zero warnings allowed), HTMLHint and the TypeScript typecheck
- `bun run typecheck` - Run the TypeScript compiler without emitting
- `bun run test` - Run the unit tests with `bun test --isolate`, so no file sees what another left behind
- `bun run test:watch` - Run the unit tests in watch mode
- `bun run e2e:fixture:install` - Install the e2e fixture app's dependencies (once, before the first e2e run)
- `bun run test:e2e` - Build the extension and run the Playwright suite against the fixture app (`test:e2e:headed` and `test:e2e:debug` set `HEADED=1` to show Chrome; `test:e2e:ui` opens the Playwright UI). Switches, ports and fixtures: [e2e/README.md](e2e/README.md)
- `bun run e2e:soak` - Opt-in soak check: ten minutes (`SOAK_MINUTES`) of a busy fixture page with the panel recording; checks the panel still answers and every buffer stays at its cap. Run at each round's QA, not part of `test:e2e`
- `bun run reload` - Open `http://reload.extensions/`; macOS only (`open`) and needs the third-party Extensions Reloader extension. Elsewhere, reload the extension in `chrome://extensions`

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

Plugins and apps add panels to the Plugins tab and sections to the inspector with the `aurelia-devtools-plugin-register` window event; the older `aurelia-devtools-panel-data`, `aurelia-devtools-panel-remove` and `aurelia-devtools-panel-clear` events still show static panels. See [Plugin API (experimental)](https://rar91279.github.io/devtools/aurelia-devtools/2.0/plugins.html#_plugin_api_experimental); authors copy the types from [aurelia-devtools-plugin.d.ts](docs/antora/modules/ROOT/attachments/aurelia-devtools-plugin.d.ts), and `tests/plugin-types.spec.ts` keeps that file equal to the source types.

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
- **Sources Application** (`src/sources/`) - Aurelia 2 app rendering the read-only Sources sidebar pane
- **Extension Scripts**:
  - `detector.ts` - Detects Aurelia versions on web pages
  - `background.ts` - Service worker managing extension state
  - `contentscript.ts` - Finds Aurelia instances in DOM
  - `prehook.ts` - Early page hook at `document_start` (app capture and the Redux DevTools shim)
  - `devtools.ts` - Creates the Aurelia panel, the Elements pane and the Sources pane and injects the page hook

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
│   ├── devtools-shell.ts   # Detection, selection, theme and settings shared by the surfaces
│   ├── sidebar-debug-host.ts # Communication layer with the inspected page
│   ├── format.ts           # Value formatting helpers shared by the components
│   └── components/         # Shared elements (inspector-view, property-list, settings-page, tab-bar, split-pane, …)
├── panel/                  # Aurelia panel (panel-app, tabs/)
├── sources/                # Sources pane application
├── hook/                   # Page-side hook evaluated inside the inspected page
├── hook-plugins/           # Page code of the i18n, Validation and Timeline tabs and of some agent tools, loaded on demand
├── hook-agents/            # The panel's judgement for the agent tools, loaded with the first call that needs it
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

See [Known limitations](https://rar91279.github.io/devtools/aurelia-devtools/2.0/troubleshooting.html#_known_limitations) and [Aurelia 1 differences](https://rar91279.github.io/devtools/aurelia-devtools/2.0/aurelia-1.html) in the user guide.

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

1. `bun install`, then `bun run start` (watch build) or `bun run build`, and load `dist/` as an unpacked extension.
2. Read [CLAUDE.md](CLAUDE.md) first: layout, conventions and commands for people and coding agents alike ([AGENTS.md](AGENTS.md) points there too).
3. Before you commit: `bun run test`, `bun run lint` (zero warnings, typecheck included) and `bun run build`. The build prints the bytes left under the size bars of `hook.js`, `hook-plugins.js`, `hook-agents.js` and `prehook.js` and fails over one.
4. End-to-end tests, their fixture apps and ports and the opt-in measure switches are described in [e2e/README.md](e2e/README.md).
5. UI changes follow [docs/team/design-constraints.md](docs/team/design-constraints.md); user-visible changes update the Antora pages in `docs/antora`, the only full guide.
6. Commits use Conventional Commits: `type(scope): lowercase imperative summary`.

## Credits

This extension is based on the original work by Brandon Seydel from the [aurelia-inspector](https://github.com/brandonseydel/aurelia-inspector) repository.

## License

MIT
