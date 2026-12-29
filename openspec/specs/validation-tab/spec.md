# validation-tab Specification

## Purpose

The Aurelia panel's Validation tab on Aurelia 1 (aurelia-validation) and Aurelia 2 (@aurelia/validation-html): every validation controller on the page with its trigger, renderers, fields, objects, rules and errors, Validate and Reset, fields with & validate that no controller sees, and Show in Validation from the panel inspector.

## Requirements

### Requirement: Validation controllers list
The Validation tab SHALL list every validation controller held by an own property of a component view-model on the page, as "<component>.<property>" with its field count and error count, on Aurelia 1 (aurelia-validation `ValidationController`) and Aurelia 2 (`@aurelia/validation-html` `ValidationController`). There SHALL be no totals; the status bar SHALL say "and N more" when the page holds more controllers than are listed.

#### Scenario: Forms page [e2e]
- **WHEN** the Validation tab is shown on the v2 `/forms?plugins` page and on the v1 `/plugin-demo?plugin` page
- **THEN** the list has one controller, `forms-page.validation` (v2) or `plugin-demo.controller` (v1), with 1 field

#### Scenario: Empty [unit]
- **WHEN** no view-model holds a controller
- **THEN** the tab reads "No validation controller on this page." and the status bar has no count

### Requirement: Empty validation tab
With no controller the tab SHALL read "No validation controller on this page." and name how a component creates one on that version.

#### Scenario: Names the v2 way [unit]
- **WHEN** a v2 page has no controller
- **THEN** the empty state names `newInstanceForScope(IValidationController)`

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

### Requirement: Controller tables
The controller detail SHALL show, as collapsible sections with their row count in the count slot, a Fields table (Property, Element, Trigger, Rules), an Objects table for objects added with `addObject`, a Rules table per property (rule by `messageKey`, sequence, tag, "when" when the rule has a condition), and an Errors table (Property, Message, Value) from `results`. The Errors section SHALL come first and open when it has rows; Rules SHALL start closed.

#### Scenario: Required rule [e2e]
- **WHEN** the user selects the forms-page controller on the v2 fixture
- **THEN** Fields has `name` with Element `input.forms-name`, Trigger `focusout`, Rules `required`, and Rules lists `name` `1. required`

#### Scenario: Validation detail sections [unit]
- **WHEN** a controller with one field and one error is selected
- **THEN** the first section is "Errors" with the count 1, open, and the detail has no `h3`

#### Scenario: Validated header [unit]
- **WHEN** a controller with one field is selected
- **THEN** the Fields headers read Property, Element, Trigger and Rules, and no column says whether the field has validated

### Requirement: Value of an error
The Errors table SHALL show the preview of the value that the property holds. It SHALL be read without running a getter of the app; where only a getter could tell, the cell SHALL be empty. A rule on a path such as `address.city` SHALL show the value at its end. Hide values SHALL apply to it. Agents SHALL get the rule as before and no value. Aurelia 1 and Aurelia 2.

#### Scenario: Empty name [unit]
- **WHEN** the required `name` is an empty string
- **THEN** the cell reads `""`

#### Scenario: Getter [unit]
- **WHEN** the property is a getter that nothing observes
- **THEN** the cell is empty and the getter did not run

#### Scenario: Value changed since [unit]
- **WHEN** the property of a listed error gets another value
- **THEN** the cell shows it with the next read, without Refresh

#### Scenario: Hidden name [unit]
- **WHEN** the property is `password`
- **THEN** the cell reads `[hidden]`

#### Scenario: In Chrome [e2e]
- **WHEN** a form with a wrong value is validated, on both fixtures
- **THEN** its error row shows the value

### Requirement: Value of an observable property
The Errors table SHALL show the value of a property that `@observable` of Aurelia 1 or Aurelia 2 made, also when its accessor is on the prototype. The hook SHALL read what Aurelia stores, SHALL NOT run a getter of the app and SHALL NOT create an observer. When nothing is stored yet, the cell SHALL be empty.

#### Scenario: Aurelia 2 [unit]
- **WHEN** `@observable` stands on the class or on the field `name`, and "" was written
- **THEN** the cell reads `""`

#### Scenario: Aurelia 1 [unit]
- **WHEN** `@observable name` holds "Bo"
- **THEN** the cell reads `"Bo"`

#### Scenario: Getter of the app [unit]
- **WHEN** the property is a getter with `@computedFrom` or `@computed`
- **THEN** the cell is empty and the getter did not run

#### Scenario: Nothing stored [unit]
- **WHEN** the property was never read or written
- **THEN** the cell is empty and the object has no new observer

#### Scenario: Observable in Chrome [e2e]
- **WHEN** a form with an `@observable` field is validated, on both fixtures
- **THEN** its error row shows the value

### Requirement: Controller actions
The controller detail SHALL offer Validate and Reset, which call the controller's `validate()` and `reset()`, and Reveal in Elements per field.

#### Scenario: Validate shows the error [e2e]
- **WHEN** the user presses Validate with the Name field empty, on both fixtures
- **THEN** Errors has one row for `name` with the rule `required`, and the list's error count is 1

### Requirement: Fields no controller sees
On Aurelia 2 the tab SHALL find property bindings with the `validate` binding behavior that no listed controller has registered, and show the notice "N fields have & validate but no controller" above the list, naming each field's element and component, with "Elements" (title "Reveal the first of these fields in Elements") revealing the first in Elements and a hint to use `newInstanceForScope(IValidationController)`. Aurelia 1 shows no notice (aurelia-validation throws).

#### Scenario: Unscoped controller [unit]
- **WHEN** a view-model holds a controller from `resolve(IValidationController)` and its template binds `value.bind="email & validate"`
- **THEN** the notice names that input and its component

### Requirement: Validation tab reads on demand
The Validation tab's page code SHALL live in `build/hook-plugins.js` (see the i18n tab) and SHALL read only public or unmangled framework fields: controller `bindings`, `subscribers`, `results`, `objects`, `renderers`, `validateTrigger`; connector `trigger`, `defaultTrigger`, `propertyBinding`; rules from `Symbol.metadata` (Aurelia 2) or `__rules__` (Aurelia 1). A read SHALL be capped at 200 controllers and 500 fields.

#### Scenario: Production build [e2e]
- **WHEN** the tab reads the production-built v2 fixture
- **THEN** the trigger and rules shown match the unminified values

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

### Requirement: Validation list keyboard
The controllers list SHALL be a keyboard listbox like the Plugins list: one Tab stop, Up and Down, Home and End, PageUp and PageDown move the selection, Enter goes to the detail and Esc comes back, and it fills the pane width.

#### Scenario: Validation list keyboard [unit]
- **WHEN** the list holds two controllers, the first has focus and the user presses Down
- **THEN** the second controller is selected and shown, and only it has `tabindex="0"`

### Requirement: Way back to the component
The controller detail head SHALL start with "Select in Components" (`aria-label` "Select in Components: <component>", title "Select <component> in Components (Alt+C)"), which selects the controller's component in the Components tab, before Validate and Reset. An Errors row whose property has a Fields row with an element SHALL have Reveal in Elements.

#### Scenario: Way back to the component [unit]
- **WHEN** the user presses "Select in Components" (titled "Select forms-page in Components (Alt+C)")
- **THEN** the Components tab is shown with the controller's component selected

### Requirement: Errors are current
While the Validation tab is shown, changed errors SHALL appear without Refresh after the page validated or reset a field. It SHALL also read again within 300 ms after the component tree changes. A read that brings the same data SHALL keep the shown rows, and with them the keyboard focus and a text selection. A hidden tab SHALL read nothing.

#### Scenario: Errors after a blur [e2e]
- **WHEN** the tab is shown and the user leaves a required field empty on the page
- **THEN** the error is listed; after a valid value and another blur the section says "No errors."

#### Scenario: Hidden tab [unit]
- **WHEN** another tab is shown
- **THEN** no validation data is read

#### Scenario: Form opened later [unit]
- **WHEN** the component tree changes twice within 300 ms
- **THEN** the controllers are read once

#### Scenario: Same data after a tree change [unit]
- **WHEN** Reveal in the Errors table has the focus and the component tree changes, but the validation data does not
- **THEN** the same button keeps the focus

### Requirement: Cheap signal for changed errors
Once a second the shown tab SHALL ask the page whether the errors of the controllers it last read, or whether they have a result at all, differ from what it shows, and read again only when they do. The page SHALL answer with true or false only, without a walk through the app, and SHALL add nothing to the app's controllers.

#### Scenario: Unchanged errors [unit]
- **WHEN** a field is validated again with the same message, or an agent reads the forms
- **THEN** the page answers false, or as before the agent's read

#### Scenario: First valid result [unit]
- **WHEN** a controller without results is validated and every field is valid
- **THEN** the page answers true, and the section then reads "No errors."

### Requirement: Not validated yet
While a controller has no validation result, its Errors section and the Validation section of the inspector SHALL read "Not validated yet.", and neither they nor the Errors column of the list SHALL show a count. "No errors." SHALL show only when there are results and all are valid. A run of a controller without a rule that always applies leaves no result, so there the Errors section SHALL read "No errors reported.".

#### Scenario: Fresh form [unit]
- **WHEN** the controller has rules and an empty list of results
- **THEN** the section reads "Not validated yet." and no 0 is shown

#### Scenario: Valid form [unit]
- **WHEN** every result is valid
- **THEN** the section reads "No errors."

#### Scenario: No rule that always applies [unit]
- **WHEN** the controller has no rules, or only rules with a condition, and an empty list of results
- **THEN** the section reads "No errors reported." and no 0 is shown
