## ADDED Requirements

### Requirement: Plugin version in the registration
A plugin registration (the `aurelia-devtools-plugin-register` event and the Aurelia 1 path) MAY carry `version`, a string of at most 32 characters; `getPluginPanels()` SHALL return it with the panel head. Any other value SHALL be left out without rejecting the registration.

#### Scenario: Version passed through [unit]
- **WHEN** a plugin registers with `version: '1.2.0'`
- **THEN** `getPluginPanels()` lists it with `version: '1.2.0'`

#### Scenario: Invalid version [unit]
- **WHEN** a plugin registers with `version: 3`
- **THEN** it is listed without `version`
