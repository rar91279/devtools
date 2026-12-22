## Why

The user (2026-12-22): "consider publishing exactly version of aurelia used by application (deriving from build version of aurelia core libs) and plugin versions into plugins tab". Today the extension knows only the major version (1 or 2, `src/hook/apps.ts`), shown as "Aurelia 2 on this page" in the Settings footer and as "Aurelia N" in Overview headers when apps differ.

Feasibility at HEAD (design "Research"): no built Aurelia package carries its version. `@aurelia/kernel`, `@aurelia/runtime`, `@aurelia/runtime-html`, `aurelia`, `@aurelia/router`, `@aurelia/i18n`, `@aurelia/validation`, `@aurelia/state`, `@aurelia/dialog` 2.0.0-rc.2 and `aurelia-framework` 1.4.1, `aurelia-binding` 2.5.4, `aurelia-templating` 1.11.1, `aurelia-router`, `aurelia-i18n`, `aurelia-store`, `aurelia-validation`, `aurelia-dialog` hold no version constant, no version string literal, no banner and no version in their source maps; `i18next` has none either. A bundled production app therefore carries no proof of its Aurelia version. The only proof DevTools already holds without a request to the app's server is the URL of a loaded script or a source-mapped original that names the package with its version: CDN paths (`/npm/aurelia@2.0.0-rc.2/`, `unpkg.com/aurelia-framework@1.4.1/`, `esm.sh`, `ga.jspm.io/npm:`), jspm folders (`jspm_packages/npm/aurelia-framework@1.4.1/`, the classic Aurelia 1 setup) and isolated installs (`node_modules/.pnpm/@aurelia+kernel@2.0.0-rc.2/`, `node_modules/.bun/...`) as Vite and webpack dev servers expose them through source maps.

## What Changes

- A pure parser (`src/shared/package-versions.ts`) reads known Aurelia package names and exact versions from URLs; a debug host method lists the `script` and `sm-script` resource URLs DevTools holds (`chrome.devtools.inspectedWindow.getResources`, already used) and returns `{ package, version, url }` for each package with exactly one proven version. Read on demand (Overview, Plugins tab or Settings shown), cached until the page navigates. 0 hook bytes, no install time.
- The app's Aurelia version: from `@aurelia/runtime-html`, `@aurelia/kernel`, `aurelia` or `@aurelia/runtime` (Aurelia 2) or `aurelia-framework` (Aurelia 1), only when its major matches the detected version. Shown in the Settings footer ("Aurelia 2.0.0-rc.2 on this page") and in the Overview app header where "Aurelia N" goes; the title names the package and the URL it came from. Otherwise nothing changes ("Aurelia 2 on this page", no Overview version unless apps differ).
- The Plugins tab: the Dialogs, i18n and Validation rows show their package and version in the detail header when proven ("@aurelia/i18n 2.0.0-rc.2", title with the URL). A plugin that registers a panel may pass its own `version` string (at most 32 characters); the detail header shows it as "<version>, reported by the plugin".
- Nothing is guessed: no version means no text.

## Capabilities

### Modified Capabilities
- `devtools-settings`: the About line shows the exact Aurelia version when proven.
- `overview-tab`: the app header shows the exact version when proven.
- `plugin-ui`: plugin rows show a proven package version or the version the plugin reports.
- `plugin-api`: a registration may carry `version`.

## Impact

Code: new `src/shared/package-versions.ts`; `src/sidebar/sidebar-debug-host.ts` (one method); `devtools-shell.ts`, `settings-page.ts|html`, `overview-tab.ts|html`, `plugins-tab.ts|html`; `src/hook/plugins.ts` (pass `version` through, at most 100 bytes). Unit tests with real URL samples; e2e on both fixtures through a routed versioned script URL. Agent tools (`aurelia_read apps`) not built: they run in the page, which cannot read the DevTools resource list (design D7, backlog).
