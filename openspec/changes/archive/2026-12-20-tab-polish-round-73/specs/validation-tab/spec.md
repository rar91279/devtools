## MODIFIED Requirements

### Requirement: Controller tables
The controller detail SHALL show, as collapsible sections with their row count in the count slot, a Fields table (Property, Element, Trigger, Rules, Validated), an Objects table for objects added with `addObject`, a Rules table per property (rule by `messageKey`, sequence, tag, "when" when the rule has a condition), and an Errors table (Property, Message, Rule) from `results`. The Errors section SHALL come first and open when it has rows; Rules SHALL start closed.

#### Scenario: Required rule [e2e]
- **WHEN** the user selects the forms-page controller on the v2 fixture
- **THEN** Fields has `name` with Element `input.forms-name`, Trigger `focusout`, Rules `required`, and Rules lists `name` `1. required`

#### Scenario: Validation detail sections [unit]
- **WHEN** a controller with one field and one error is selected
- **THEN** the first section is "Errors" with the count 1, open, and the detail has no `h3`

#### Scenario: Validated header [unit]
- **WHEN** a controller with one field is selected
- **THEN** the Fields headers read Property, Element, Trigger, Rules and Validated, and Validated has the title "Whether the field has validated once"
