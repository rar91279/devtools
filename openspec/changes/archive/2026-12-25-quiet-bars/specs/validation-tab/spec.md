## MODIFIED Requirements

### Requirement: Validation controllers list
The Validation tab SHALL list every validation controller held by an own property of a component view-model on the page, as "<component> › <property>" with its field count and error count, on Aurelia 1 (aurelia-validation `ValidationController`) and Aurelia 2 (`@aurelia/validation-html` `ValidationController`). There SHALL be no totals; the status bar SHALL say "and N more" when the page holds more controllers than are listed.

#### Scenario: Forms page [e2e]
- **WHEN** the Validation tab is shown on the v2 `/forms?plugins` page and on the v1 `/plugin-demo?plugin` page
- **THEN** the list has one controller, `forms-page › validation` (v2) or `plugin-demo › controller` (v1), with 1 field

#### Scenario: Empty [unit]
- **WHEN** no view-model holds a controller
- **THEN** the tab reads "No validation controller on this page." and the status bar has no count
