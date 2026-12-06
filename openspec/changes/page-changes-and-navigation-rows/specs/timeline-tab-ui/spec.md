## ADDED Requirements

### Requirement: No duplicate rows after navigations
The Timeline SHALL show each hook row at most once per document. It SHALL lower its read position only when the hook's `timeOrigin` changed.

#### Scenario: Three router navigations [unit]
- **GIVEN** a recording with the rows of seq 1 to 3
- **WHEN** a snapshot with the same `timeOrigin` and rows 1 to 7 arrives after a same-document navigation
- **THEN** the list has 7 rows and the Navigation chip reads "Navigation 7"

#### Scenario: Real DevTools [e2e]
- **WHEN** the user records on `/old-users`, then clicks About, User 1 and Home
- **THEN** the list has one "page load /old-users → /users/1" row and three "Navigating to" / "Navigated to" pairs

### Requirement: Navigation row words
Navigation rows SHALL read "Navigating to <path>", "Navigated to <path>", "Navigated to <path> (redirected from <from>)", "Navigation to <path> cancelled" or "Navigation to <path> failed: <error>". The Component column of a "Navigated to" row SHALL show the routed component as a link that selects it in Components.

#### Scenario: User page [e2e]
- **WHEN** the user clicks "User 1" while recording
- **THEN** a row reads "Navigated to /users/1" and its Component column shows `user-detail`

### Requirement: Navigation row detail
The Event section of a navigation row SHALL list "Path", "Trigger" ("back or forward" or "link or code"), "Components" (routed components from the root, joined by " > "), and "Redirected from" and "Error" when present.

#### Scenario: Back button [unit]
- **WHEN** a navigation row with trigger `popstate` is selected
- **THEN** the Event section shows "Trigger" "back or forward"
