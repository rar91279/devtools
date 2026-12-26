## ADDED Requirements

### Requirement: Errors are current or say when they were read
While the Validation tab is shown, new errors SHALL appear after the page validated a field, without Refresh. Where the page gives no cheap signal for it, the empty Errors section SHALL read "No errors when last read. Refresh to read again." instead of "No errors." A hidden tab SHALL read nothing.

#### Scenario: Errors after a blur [e2e]
- **WHEN** the tab is shown and the user leaves a required field empty on the page
- **THEN** the error is listed, or the section says that it shows what was last read

#### Scenario: Hidden tab [unit]
- **WHEN** another tab is shown
- **THEN** no validation data is read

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
