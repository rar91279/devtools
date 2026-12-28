## MODIFIED Requirements

### Requirement: Navigation row detail
The Details section of a navigation row SHALL list "From" (the path of the finished navigation before it, only while that row of the same page is in the recording), "Path", "Trigger" ("back or forward" or "link or code"), "Components" (routed components from the root, joined by " > "), and "Redirected from" and "Error" when present. Its Payload section SHALL start closed.

#### Scenario: Back button [unit]
- **WHEN** a navigation row with trigger `popstate` is selected
- **THEN** the Details section shows "Trigger" "back or forward"

#### Scenario: Page before [unit]
- **WHEN** a navigation to `/about` follows one to `/`
- **THEN** the first facts are "From" "/" and "Path" "/about", and Payload is closed

#### Scenario: First navigation [unit]
- **WHEN** no finished navigation stands before the row
- **THEN** there is no "From"
