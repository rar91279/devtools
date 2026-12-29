## MODIFIED Requirements

### Requirement: Navigation row detail
The Details section of a navigation row SHALL list "From" (the path of the finished navigation before it), "Path", "Trigger" ("back or forward" or "link or code"), "Components" (routed components from the root, joined by " > "), and "Redirected from" and "Error" when present. "From" SHALL be left out unless the recording holds that row, of the same page, and by the router's numbers no navigation between them is missing. Its Payload section SHALL start closed.

#### Scenario: Back button [unit]
- **WHEN** a navigation row with trigger `popstate` is selected
- **THEN** the Details section shows "Trigger" "back or forward"

#### Scenario: Page before [unit]
- **WHEN** a navigation to `/about` follows one to `/`
- **THEN** the first facts are "From" "/" and "Path" "/about", and Payload is closed

#### Scenario: First navigation [unit]
- **WHEN** no finished navigation stands before the row
- **THEN** there is no "From"

#### Scenario: A navigation was not recorded [unit]
- **WHEN** navigation 2 to `/` and navigation 4 to `/about` are in the list and 3 is not
- **THEN** the row to `/about` has no "From"

#### Scenario: Page load on Aurelia 1 [unit]
- **WHEN** Record was pressed after an Aurelia 1 page had loaded and the first navigation follows
- **THEN** it has no "From", because the count starts with our script
