## ADDED Requirements

### Requirement: Odd source maps keep navigation working
Source lookups SHALL skip map sources that are not strings and SHALL keep a source path that does not URI-decode as it is. A mapping segment with 2 or 3 fields SHALL map its column only and SHALL NOT change the original line of later segments.

#### Scenario: Null and percent sources [unit]
- **WHEN** a map's sources are `[null, 'src/50%.ts', 'src/user-card.ts']` and `byName('user-card')` runs
- **THEN** it returns one path, `src/user-card.ts`

#### Scenario: Short segment [unit]
- **WHEN** a map's mappings hold a 2-field segment on line 1 and a 4-field segment on line 2
- **THEN** the line 2 position maps to its original line, not `NaN`

### Requirement: Framework frames by package path
A stack frame SHALL count as framework code only when its URL is under `@aurelia/`, under an Aurelia 1 package's `dist/` or `src/` (`aurelia-<name>/` with an optional `@version`), under `node_modules` or `jspm_packages`, or in the extension. App code whose path merely contains `aurelia-` SHALL count as app code.

#### Scenario: App path named aurelia [unit]
- **WHEN** a stack's first frame is `https://example.test/aurelia-admin/assets/index.js:10:5`
- **THEN** `appFrameFirst` keeps it as the app frame

#### Scenario: Aurelia 1 and 2 packages [unit]
- **WHEN** frames are `/node_modules/aurelia-binding/dist/native-modules/aurelia-binding.js`, `https://cdn.test/aurelia-templating@1.11.1/dist/amd/aurelia-templating.js`, `/node_modules/.vite/deps/@aurelia_runtime.js`, `/@aurelia/runtime/dist/esm/index.mjs` and `/jspm_packages/npm/aurelia-binding@1.7.3/aurelia-binding.js`
- **THEN** each counts as framework code
