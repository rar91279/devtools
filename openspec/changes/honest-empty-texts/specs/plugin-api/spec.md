## ADDED Requirements

### Requirement: Register again to refresh
Dispatching `aurelia-devtools-plugin-register` again with the same id SHALL make an open panel or inspector section of that plugin read again within a second. The guide SHALL say so: "Your data changed? Dispatch aurelia-devtools-plugin-register again with the same id. An open panel is read again within a second."

#### Scenario: Open panel [unit]
- **WHEN** the panel of a plugin is shown, its data changes and the plugin registers again
- **THEN** the panel shows the new data within a second

## MODIFIED Requirements

### Requirement: Built-in validation section
On Aurelia 2 apps with an `IValidator` registration, for a component whose view-model has an own property with `validate`, `addObject` and a `results` array, the hook SHALL provide the inspector section "Validation" with Errors, one row per invalid result (property: message), Objects and the action "Validate now". Without a result it SHALL have the summary "Not validated yet." in place of Errors.

#### Scenario: Errors after validate
- **WHEN** the fixture form is selected, its "Validation" section is expanded and the user presses "Validate now" with the name field empty
- **THEN** the section shows Errors 1 and a row labelled "name"

#### Scenario: Nothing validated [unit]
- **WHEN** the controller's list of results is empty
- **THEN** the section reads "Not validated yet." and has no row Errors
