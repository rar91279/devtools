## ADDED Requirements

### Requirement: Exact Aurelia version when proven
When a script or source-mapped URL DevTools lists names exactly one version of the app's core package (`@aurelia/runtime-html`, `@aurelia/kernel`, `aurelia` or `@aurelia/runtime` for Aurelia 2, `aurelia-framework` for Aurelia 1) and its major equals the detected version, the About line SHALL read "Aurelia <version> on this page" with a title naming the package and the URL. Otherwise it SHALL read "Aurelia <n> on this page". The extension SHALL NOT fetch anything from the page's server for this.

#### Scenario: CDN URL [unit]
- **WHEN** Aurelia 2 is detected and DevTools lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs`
- **THEN** the footer reads "Aurelia 2.0.0-rc.2 on this page" and its title names `aurelia` and that URL

#### Scenario: Bundled app [unit]
- **WHEN** Aurelia 2 is detected and the only script is `/assets/index-4f2a.js`
- **THEN** the footer reads "Aurelia 2 on this page"

#### Scenario: Two copies [unit]
- **WHEN** DevTools lists `@aurelia/kernel` 2.0.0-rc.1 and 2.0.0-rc.2
- **THEN** no exact version is shown

#### Scenario: Major mismatch [unit]
- **WHEN** Aurelia 1 is detected and a URL names `aurelia@2.0.0-rc.2`
- **THEN** the footer reads "Aurelia 1 on this page"
