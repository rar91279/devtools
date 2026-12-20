## ADDED Requirements

### Requirement: Built-in i18n Timeline rows
While the Timeline records with the Plugins layer on, each locale change of the page's i18n service SHALL add one Plugins row tagged "i18n" titled "Locale <old> → <new>" with `Old` and `New` in its detail, on Aurelia 1 and 2. The rows SHALL come from an i18next `languageChanged` listener that exists only while that recording runs; Stop, the layer going off and DevTools closing SHALL remove it.

#### Scenario: Locale change [unit]
- **WHEN** built-in Timeline rows are on, the locale is `en` and the service switches to `de`
- **THEN** one row "Locale en → de" is recorded with label "i18n" and detail `Old: en`, `New: de`

#### Scenario: Off removes the listener [unit]
- **WHEN** built-in Timeline rows are turned on and then off, and the locale changes
- **THEN** no row is recorded and i18next has no listener left from the hook

#### Scenario: Locale rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user records in the Timeline and switches the locale to `de`
- **THEN** the Timeline shows the Plugins chip and a row "Locale en → de" tagged "i18n"

#### Scenario: Locale rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user records in the Timeline and the locale changes to `de`
- **THEN** the Timeline shows a row "Locale en → de" tagged "i18n"

### Requirement: Built-in validation Timeline rows
While the Timeline records with the Plugins layer on, each fulfilled run of a validation controller's `validate` SHALL add one Plugins row tagged "Validation" titled "Validated <component>.<property>" (else the object's class name) with its duration and `Object`, `Property`, `Rules` and `Errors` in its detail, on Aurelia 1 and 2. It SHALL wrap `validate` on the prototypes of the controllers found when recording starts and put every original back on Stop, layer off or DevTools closing.

#### Scenario: Run counted [unit]
- **WHEN** built-in Timeline rows are on and the `form.validation` controller's `validate()` resolves with three results, one invalid
- **THEN** one row "Validated form.validation" is recorded with label "Validation", detail `Property: all`, `Rules: 3`, `Errors: 1`, and a duration

#### Scenario: Restored on off [unit]
- **WHEN** built-in Timeline rows are turned on and then off
- **THEN** the controller class's `validate` is the original function again and a later run records nothing

#### Scenario: Validation rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user opens the forms page, records in the Timeline and runs validation
- **THEN** the Timeline shows a row starting "Validated" tagged "Validation" whose detail has `Rules` and `Errors`

#### Scenario: Validation rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user opens the plugin demo, records in the Timeline and runs validation
- **THEN** the Timeline shows a row starting "Validated" tagged "Validation"

## MODIFIED Requirements

### Requirement: Page access for the on-demand plugin script
The hook SHALL offer `build/hook-plugins.js` one read-only entry point with the app records, the controller walk, a controller's component id and back, the transport sanitizer, the expression unparser and the plugin Timeline row function (kept only while the Timeline records with the Plugins layer on), so the script shares the hook's ids and Timeline. It SHALL add no global other than the hook object.

#### Scenario: Same ids as the tree [unit]
- **WHEN** the on-demand script asks the entry point for the id of a controller that the component tree lists as `aui-3`
- **THEN** it gets `aui-3`

#### Scenario: Row function [unit]
- **WHEN** the Timeline records with the Plugins layer on and the script records `{ title: 'Locale en → de' }` with label "i18n" through the entry point, then recording stops and it records again
- **THEN** the Timeline has one `plugins` row "Locale en → de" with `Plugin: i18n` in its detail
