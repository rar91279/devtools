## MODIFIED Requirements

### Requirement: Exact version in the app header
When the exact Aurelia version is proven (devtools-settings "Exact Aurelia version when proven" and "Version proof belongs to the app"), the app header of that app SHALL show "Aurelia <version>" in the muted version slot with the same title, read when the Overview is shown. Without proof the header SHALL follow "One section per app". Aurelia 1 and Aurelia 2.

#### Scenario: Proven version [e2e]
- **WHEN** the v2 fixture's entry script is served at a path naming `aurelia@<the fixture's aurelia version>` and the Overview is shown
- **THEN** the app header shows "Aurelia <that version>"

#### Scenario: Bundled fixture [e2e]
- **WHEN** the Overview is shown on the v1 or the v2 fixture as built
- **THEN** the app header shows no version

#### Scenario: CDN copy in another frame [unit]
- **WHEN** the Overview lists a bundled Aurelia 2 app of the top frame and DevTools also lists `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25/dist/native-modules/index.mjs` loaded by an iframe
- **THEN** the app header shows no exact version
