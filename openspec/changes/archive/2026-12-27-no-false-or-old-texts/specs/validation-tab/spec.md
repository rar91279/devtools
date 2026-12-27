## ADDED Requirements

### Requirement: Errors are current
While the Validation tab is shown, changed errors SHALL appear without Refresh after the page validated or reset a field. It SHALL also read again within 300 ms after the component tree changes. A hidden tab SHALL read nothing.

#### Scenario: Errors after a blur [e2e]
- **WHEN** the tab is shown and the user leaves a required field empty on the page
- **THEN** the error is listed; after a valid value and another blur the section says "No errors."

#### Scenario: Hidden tab [unit]
- **WHEN** another tab is shown
- **THEN** no validation data is read

#### Scenario: Form opened later [unit]
- **WHEN** the component tree changes twice within 300 ms
- **THEN** the controllers are read once

### Requirement: Cheap signal for changed errors
Once a second the shown tab SHALL ask the page whether the errors of the controllers it last read differ from the shown ones, and read again only when they do. The page SHALL answer with true or false only, without a walk through the app, and SHALL add nothing to the app's controllers.

#### Scenario: Unchanged errors [unit]
- **WHEN** a field is validated again with the same message, or an agent reads the forms
- **THEN** the page answers false, or as before the agent's read

## MODIFIED Requirements

### Requirement: Controller tables
The controller detail SHALL show, as collapsible sections with their row count in the count slot, a Fields table (Property, Element, Trigger, Rules), an Objects table for objects added with `addObject`, a Rules table per property (rule by `messageKey`, sequence, tag, "when" when the rule has a condition), and an Errors table (Property, Message, Rule) from `results`. The Errors section SHALL come first and open when it has rows; Rules SHALL start closed.

#### Scenario: Required rule [e2e]
- **WHEN** the user selects the forms-page controller on the v2 fixture
- **THEN** Fields has `name` with Element `input.forms-name`, Trigger `focusout`, Rules `required`, and Rules lists `name` `1. required`

#### Scenario: Validation detail sections [unit]
- **WHEN** a controller with one field and one error is selected
- **THEN** the first section is "Errors" with the count 1, open, and the detail has no `h3`

#### Scenario: Validated header [unit]
- **WHEN** a controller with one field is selected
- **THEN** the Fields headers read Property, Element, Trigger and Rules, and no column says whether the field has validated

### Requirement: Validation tab reads on demand
The Validation tab's page code SHALL live in `build/hook-plugins.js` (see the i18n tab) and SHALL read only public or unmangled framework fields: controller `bindings`, `subscribers`, `results`, `objects`, `renderers`, `validateTrigger`; connector `trigger`, `defaultTrigger`, `propertyBinding`; rules from `Symbol.metadata` (Aurelia 2) or `__rules__` (Aurelia 1). A read SHALL be capped at 200 controllers and 500 fields.

#### Scenario: Production build [e2e]
- **WHEN** the tab reads the production-built v2 fixture
- **THEN** the trigger and rules shown match the unminified values
