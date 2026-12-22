## ADDED Requirements

### Requirement: Exact version in the app header
When the exact Aurelia version is proven (devtools-settings "Exact Aurelia version when proven"), each app header of that major version SHALL show "Aurelia <version>" in the muted version slot with the same title, read when the Overview is shown. Without proof the header SHALL follow "One section per app". Aurelia 1 and Aurelia 2.

#### Scenario: Proven version [e2e]
- **WHEN** the v2 fixture's entry script is served at a path naming `aurelia@<the fixture's aurelia version>` and the Overview is shown
- **THEN** the app header shows "Aurelia <that version>"

#### Scenario: Bundled fixture [e2e]
- **WHEN** the Overview is shown on the v1 or the v2 fixture as built
- **THEN** the app header shows no version
