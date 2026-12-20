## MODIFIED Requirements

### Requirement: Built-in validation Timeline rows
While the Timeline records with the Plugins layer on, each fulfilled `validate` run SHALL add one Plugins row tagged "Validation" titled "Validated <component>.<property>" (else the class name) with its duration and `Object`, `Property`, `Rules`, `Errors` detail, on Aurelia 1 and 2, also for controllers created after Record. Each class is wrapped once; Stop, layer off and DevTools closing restore every original.

#### Scenario: Run counted [unit]
- **WHEN** built-in Timeline rows are on and the `form.validation` controller's `validate()` resolves with three results, one invalid
- **THEN** one row "Validated form.validation" is recorded with label "Validation", detail `Property: all`, `Rules: 3`, `Errors: 1`, and a duration

#### Scenario: Controller created after Record on Aurelia 2 [unit]
- **WHEN** built-in Timeline rows are on with no controller on the page, then the root container's `IValidationController` factory constructs a controller owned by `form.validation` and it runs `validate()`
- **THEN** one row "Validated form.validation" is recorded

#### Scenario: Controller created after Record on Aurelia 1 [unit]
- **WHEN** built-in Timeline rows are on with no controller on the page, the app's `validation-errors` attribute injects `Lazy.of(ValidationController)`, and a new `ValidationController` runs `validate()` without an owner the search finds
- **THEN** one row "Validated ValidationController" is recorded

#### Scenario: Restored on off [unit]
- **WHEN** built-in Timeline rows are turned on and then off
- **THEN** the controller class's `validate` and the factory's `construct` are the original functions again and a later run records nothing

#### Scenario: Validation rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user opens the forms page, records in the Timeline and runs validation
- **THEN** the Timeline shows a row starting "Validated" tagged "Validation" whose detail has `Rules` and `Errors`

#### Scenario: Form opened after Record on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user records in the Timeline on another page, then opens the forms page and runs validation
- **THEN** the Timeline shows "Validated forms-page.validation" tagged "Validation"

#### Scenario: Validation rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user opens the plugin demo, records in the Timeline and runs validation
- **THEN** the Timeline shows a row starting "Validated" tagged "Validation"

#### Scenario: Form opened after Record on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user records in the Timeline on another page, then opens the plugin demo and runs validation
- **THEN** the Timeline shows "Validated plugin-demo.controller" tagged "Validation"

## ADDED Requirements

### Requirement: Built-in validation failed-run rows
While the Timeline records with the Plugins layer on, each rejected run of a validation controller's `validate` SHALL add one Plugins row tagged "Validation" titled "Validation failed: <message>" with its duration and `Object` and `Property` in its detail, on Aurelia 1 and 2. The wrapper SHALL return the original promise unchanged.

#### Scenario: Failed run [unit]
- **WHEN** built-in Timeline rows are on and the `form.validation` controller's `validate()` rejects with `Error('rule crashed')`
- **THEN** one row "Validation failed: rule crashed" is recorded with label "Validation", detail `Object: all`, `Property: all`, and a duration, and the caller still sees the rejection

#### Scenario: Failed run on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture's forms page, while recording, the controller's validator is replaced by one that rejects with "rule crashed" and the user runs validation
- **THEN** the Timeline shows "Validation failed: rule crashed" tagged "Validation"

#### Scenario: Failed run on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture's plugin demo, while recording, the controller's validator rejects with "rule crashed" and the user runs validation
- **THEN** the Timeline shows "Validation failed: rule crashed" tagged "Validation"
