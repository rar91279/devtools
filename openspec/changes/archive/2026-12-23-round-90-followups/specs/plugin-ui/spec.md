## MODIFIED Requirements

### Requirement: Plugin package versions
The Plugins tab detail header SHALL show, muted after the title, "<package> <version>" for Dialogs, i18n and Validation when exactly one version of their package (`@aurelia/dialog`, `@aurelia/i18n`, `@aurelia/validation`; Aurelia 1 `aurelia-dialog`, `aurelia-i18n`, `aurelia-validation`) is proven for the inspected frame (devtools-settings "Version proof belongs to the app"), with the URL in the title. Without proof it SHALL show nothing more. The list rows SHALL NOT change.

#### Scenario: Proven i18n [unit]
- **WHEN** i18n is selected and the inspected frame lists `https://unpkg.com/@aurelia/i18n@2.0.0-rc.2/dist/esm/index.mjs`
- **THEN** the detail header shows "@aurelia/i18n 2.0.0-rc.2"

#### Scenario: Nothing known [unit]
- **WHEN** Validation is selected and no URL names its package
- **THEN** the detail header shows only "Validation"

#### Scenario: Package of another frame [unit]
- **WHEN** i18n is selected and only an iframe lists `https://unpkg.com/@aurelia/i18n@2.0.0-rc.2/dist/esm/index.mjs`
- **THEN** the detail header shows only "i18n"
