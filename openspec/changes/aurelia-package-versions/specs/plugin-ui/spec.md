## ADDED Requirements

### Requirement: Plugin package versions
The Plugins tab detail header SHALL show, muted after the title, "<package> <version>" for Dialogs, i18n and Validation when exactly one version of their package is proven by a URL DevTools lists (`@aurelia/dialog`, `@aurelia/i18n`, `@aurelia/validation`; on Aurelia 1 `aurelia-dialog`, `aurelia-i18n`, `aurelia-validation`), with the URL in the title. Without proof it SHALL show nothing more. The list rows SHALL NOT change.

#### Scenario: Proven i18n [unit]
- **WHEN** i18n is selected and DevTools lists `https://unpkg.com/@aurelia/i18n@2.0.0-rc.2/dist/esm/index.mjs`
- **THEN** the detail header shows "@aurelia/i18n 2.0.0-rc.2"

#### Scenario: Nothing known [unit]
- **WHEN** Validation is selected and no URL names its package
- **THEN** the detail header shows only "Validation"

### Requirement: Version reported by a plugin
For a plugin panel registered with a `version`, the Plugins tab detail header SHALL show "<version>, reported by the plugin", muted after the title.

#### Scenario: Reported version [unit]
- **WHEN** the Cart panel registered with `version: '1.2.0'` is selected
- **THEN** the detail header shows "1.2.0, reported by the plugin"
