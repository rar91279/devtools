## ADDED Requirements

### Requirement: Minified page hook
The production build SHALL minify `build/hook.js` while keeping function and class names, SHALL ship no source map for it, and the watch build SHALL keep it unminified; the built hook SHALL stay under the byte bar recorded in the `hook-minify` design and SHALL still install the devtools hook global.

#### Scenario: Size and install [e2e]
- **WHEN** the production build's `hook.js` is loaded into a blank page
- **THEN** it is under the byte bar and `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` is defined

#### Scenario: Hook behaviour unchanged [e2e]
- **WHEN** the hook e2e groups run on the minified build on both fixtures
- **THEN** they pass as on the unminified build
