## MODIFIED Requirements

### Requirement: Validation controllers list
The Validation tab SHALL list every validation controller held by an own property of a component view-model on the page, as "<component>.<property>" with its field count and error count, on Aurelia 1 (aurelia-validation `ValidationController`) and Aurelia 2 (`@aurelia/validation-html` `ValidationController`). There SHALL be no totals; the status bar SHALL say "and N more" when the page holds more controllers than are listed.

#### Scenario: Forms page [e2e]
- **WHEN** the Validation tab is shown on the v2 `/forms?plugins` page and on the v1 `/plugin-demo?plugin` page
- **THEN** the list has one controller, `forms-page.validation` (v2) or `plugin-demo.controller` (v1), with 1 field

#### Scenario: Empty [unit]
- **WHEN** no view-model holds a controller
- **THEN** the tab reads "No validation controller on this page." and the status bar has no count

### Requirement: Show in Validation from the inspector
In the panel's Components inspector, the "Validation" section of a component that holds a validation controller SHALL offer a "Show in Validation" button in the Components-header button style (`text-btn`, `data-icon="go-to"`, like "Show in Router"). It SHALL select the Validation tab and that component's first controller there. The Elements pane and the Sources pane SHALL NOT offer it.

#### Scenario: From the forms page [unit]
- **WHEN** the forms page component is selected in the panel, its Validation section is expanded and the user presses "Show in Validation"
- **THEN** the Validation tab is active and `forms-page.validation` is selected

#### Scenario: Not in the Elements pane [unit]
- **WHEN** the same section is shown in the Elements pane
- **THEN** there is no "Show in Validation" button

#### Scenario: Both fixtures [e2e]
- **WHEN** the user presses "Show in Validation" for `forms-page` on the v2 `/forms?plugins` page and for `plugin-demo` on the v1 `/plugin-demo?plugin` page
- **THEN** the Validation tab shows that component's controller selected
