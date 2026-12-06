## ADDED Requirements

### Requirement: Check match
Next to Go, a "Check match" text button (`aria-label` "Check which route matches without navigating", disabled when the input is empty) and Shift+Enter in the input SHALL call the hook's `testRoute` with the trimmed value and show the existing result lines ("Matches …", "Redirects to …", "No route matches …", "Could not test …"). Checking SHALL NOT navigate.

#### Scenario: Check /users/2 [e2e]
- **WHEN** the user fills `/users/2?tab=info` and activates "Check match"
- **THEN** the line reads "Matches users/:id · id = 2 · query tab = info" and the page URL and `history.length` are unchanged

### Requirement: Full paths always
Route tree rows SHALL show the joined configured path of their ancestors and themselves; the root stays `(root)` and an empty child path shows the parent path plus `(default)`. There SHALL be no "Show full paths" checkbox.

#### Scenario: Nested route [unit]
- **WHEN** the tree shows a nested route `users` > `:id`
- **THEN** its row reads `users/:id` and no "Show full paths" control exists

### Requirement: Plain route values
Route detail values SHALL not show internal component ids (" (aui-N)"); the current-route header SHALL label "URL" and "Title"; on Aurelia 1 the root's right column SHALL be empty instead of "(not loaded)".

#### Scenario: Component value [unit]
- **WHEN** the detail shows a route whose component is `home-page` with id `aui-32`
- **THEN** the value reads `home-page`

## REMOVED Requirements

### Requirement: Test a path without navigating
**Reason**: "Test" could mean anything (W12); replaced by "Check match".
**Migration**: Same results and shortcut.

### Requirement: Full path toggle
**Reason**: Full paths are what users type into Navigate (H15).
**Migration**: Full paths always; the stored setting is ignored.
