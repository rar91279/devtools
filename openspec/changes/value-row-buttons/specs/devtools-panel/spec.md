## ADDED Requirements

### Requirement: Same buttons on every value row
Every row that shows a value in the shared property list or in a plugin section SHALL offer Copy, and the payload rows of Messaging, Timeline and Store SHALL also offer "More actions" with "Log to console". Controller and Scope rows SHALL have neither; a DOM element there keeps "Reveal in Elements".

#### Scenario: Plugin row [unit]
- **WHEN** a plugin section has a row with a value
- **THEN** the row has Copy on hover and focus

#### Scenario: Payload row [unit]
- **WHEN** the payload of a message is an object with `id`
- **THEN** the row `id` has Copy and "More actions" with "Log to console"

### Requirement: What a payload row logs
"Log to console" on a payload row SHALL log the live value while the page still holds the message's payload, else the copy the row shows: for a Timeline event, a store action, a message whose payload the page has freed, and a message or a store state from before a reload.

#### Scenario: Payload the page no longer has [unit]
- **WHEN** the user logs a payload row of a Timeline event, of a store action, of a message whose payload the page has freed or of a message from before a reload
- **THEN** the page console gets the shown copy of the value, labelled `<name> payload.<key>`

## MODIFIED Requirements

### Requirement: One order for Sources and Editor
Wherever a row, detail or menu offers both, Sources SHALL come directly before Editor, inside `open-actions` (`header-actions` in the inspector header) after the actions that stay in the panel, but on a Computed row before Copy and "More actions". A row, detail or menu that offers one SHALL offer the other, except a stack frame, whose own link is the Sources action, and a framework frame of the creation flame. A unit test SHALL read every template for it.

#### Scenario: Every template [unit]
- **WHEN** the templates are read
- **THEN** each Editor action follows the Sources action of the same subject
