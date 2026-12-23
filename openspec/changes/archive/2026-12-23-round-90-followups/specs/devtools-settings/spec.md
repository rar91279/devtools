## MODIFIED Requirements

### Requirement: Exact Aurelia version when proven
When a listed URL names one version of the core package (`@aurelia/runtime-html`, `@aurelia/kernel`, `aurelia` or `@aurelia/runtime` for Aurelia 2, `aurelia-framework` for Aurelia 1), its major equals the detected version and the proof belongs to the app ("Version proof belongs to the app"), the About line SHALL read "Aurelia <version> on this page" with a title naming the package and the URL. Otherwise it SHALL read "Aurelia <n> on this page". It SHALL NOT fetch anything.

#### Scenario: CDN URL [unit]
- **WHEN** Aurelia 2 is detected and the app's frame lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs`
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

## ADDED Requirements

### Requirement: Version proof belongs to the app
A script URL SHALL prove a version only when the app's own frame lists it (a `document.scripts` source or a resource-timing entry of that document). A source-mapped URL SHALL prove it only when the page has a single document and no frame is selected. The proof SHALL apply only when that frame holds exactly one app of that major. Otherwise only the major shows. Settings footer, Overview header and Plugins detail header follow this rule.

#### Scenario: CDN copy in another frame [unit]
- **WHEN** the top frame holds a bundled Aurelia 2 app and an iframe loads `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25/dist/native-modules/index.mjs`
- **THEN** with the top frame inspected the footer reads "Aurelia 2 on this page", and with the iframe selected it reads "Aurelia 2.0.0-beta.25 on this page"

#### Scenario: Two apps in one frame [unit]
- **WHEN** one frame holds two Aurelia 2 apps and lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs`
- **THEN** the footer reads "Aurelia 2 on this page"

#### Scenario: Source map on a page with an iframe [unit]
- **WHEN** the only proof is `webpack:///node_modules/.pnpm/@aurelia+kernel@2.0.0/node_modules/@aurelia/kernel/dist/esm/index.mjs` and DevTools lists two documents
- **THEN** the footer reads "Aurelia 2 on this page"
