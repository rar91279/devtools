## ADDED Requirements

### Requirement: Installed versions from a Vite dev server
When the inspected frame loaded a Vite dev client (`<base>/@vite/client`) or a pre-bundled dep (`<base>/node_modules/.vite/deps/`) from its own origin, DevTools SHALL ask `<base>/node_modules/<package>/package.json` for the Aurelia packages the dep files name, and for the core package when none does. Only JSON whose `name` is that package SHALL count; anything else SHALL leave the version unknown, without a message.

#### Scenario: Who asks, and how often [unit]
- **WHEN** Overview, Plugins and Settings read versions on that page
- **THEN** the extension page, not the inspected page, asks at most once per package, document and surface (panel, Elements pane)

#### Scenario: Dev server [e2e]
- **WHEN** a page with one app loads `/@vite/client` and `/node_modules/.vite/deps/aurelia_development.js`, and `/node_modules/aurelia/package.json` holds version 2.0.0
- **THEN** the footer reads "Aurelia 2.0.0 on this page" titled "Installed: aurelia 2.0.0", and the page has no resource entry for that request

#### Scenario: No Vite client [e2e]
- **WHEN** the same page loads neither
- **THEN** no package.json is asked for and the footer shows the major only

#### Scenario: Base path [unit]
- **WHEN** the client is `http://localhost:5199/shop/app/@vite/client`
- **THEN** `http://localhost:5199/shop/app/node_modules/<package>/package.json` is asked

#### Scenario: Missing package [unit]
- **WHEN** the server answers with its index.html, or with JSON of another name
- **THEN** that package stays unknown

#### Scenario: Other origin, two apps, iframe [unit]
- **WHEN** the client comes from another origin, or the frame holds two apps of the major, or only an iframe loaded it
- **THEN** nothing is asked for that frame

## MODIFIED Requirements

### Requirement: Exact Aurelia version when proven
When a listed URL or the page's Vite dev server names one version of the core package (`@aurelia/runtime-html`, `@aurelia/kernel`, `aurelia`, `@aurelia/runtime`; Aurelia 1 `aurelia-framework`), its major equals the detected version and the proof belongs to the app ("Version proof belongs to the app"), the About line SHALL read "Aurelia <version> on this page" with a title naming the package and the URL, or "Installed: <package> <version>". Otherwise it SHALL read "Aurelia <n> on this page".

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
