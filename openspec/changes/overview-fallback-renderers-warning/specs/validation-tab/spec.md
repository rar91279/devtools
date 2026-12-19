## MODIFIED Requirements

### Requirement: Controller detail
Selecting a controller SHALL show its default trigger (Aurelia 2: the connectors' `defaultTrigger`; Aurelia 1: `validateTrigger` by name) and its renderers (Aurelia 2: the subscribers that are not binding connectors; Aurelia 1: `renderers`). On Aurelia 1 a controller without a renderer SHALL read Renderers "none: errors are not shown on the page" in the warning colour; on Aurelia 2 it SHALL read "none" as a plain fact.

#### Scenario: Aurelia 1 trigger [unit]
- **WHEN** a v1 controller has `validateTrigger` 1 and its field uses `& validateOnChange`
- **THEN** the detail reads Default trigger `blur` and the field's Trigger `change`

#### Scenario: Aurelia 1 without renderers [unit]
- **WHEN** a v1 controller with no renderer is selected
- **THEN** Renderers reads "none: errors are not shown on the page" with the class `validation-warn`

#### Scenario: Aurelia 2 without renderers [unit]
- **WHEN** a v2 controller with no non-field subscriber is selected
- **THEN** Renderers reads "none" without the class `validation-warn`

#### Scenario: Aurelia 1 fixture [e2e]
- **WHEN** the user opens Validation on the Aurelia 1 fixture's `/plugin-demo?plugin` page
- **THEN** the selected controller's Renderers reads "none: errors are not shown on the page"
