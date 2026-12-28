## MODIFIED Requirements

### Requirement: Check match
Next to Go, a "Check match" text button (`aria-label` "Check match without navigating", disabled when the input is empty) and Shift+Enter in the input SHALL call the hook's `testRoute` with the trimmed value and show the existing result lines ("Matches …", "Redirects to …", "No route matches …", "Could not check …"). Checking SHALL NOT navigate.

#### Scenario: Check /users/2 [e2e]
- **WHEN** the user fills `/users/2?tab=info` and activates "Check match"
- **THEN** the line reads "Matches users/:id · id = 2 · query tab = info" and the page URL and `history.length` are unchanged
