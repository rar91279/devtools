## MODIFIED Requirements

### Requirement: Frames hint in the not-found notice
When the page has iframes, the Elements pane's not-found notice SHALL say "App in an iframe? Select an element inside it in Elements." as plain text, with no button.

#### Scenario: Notice text [unit]
- **WHEN** the pane shows the not-found notice and the page has iframes
- **THEN** the notice contains that sentence and no button or link names the Aurelia panel

## ADDED Requirements

### Requirement: Find component without a match
While Find component has text and no component matches, its dropdown SHALL show `No component matches "<text>"` in a status region, which is not an option.

#### Scenario: No match [unit]
- **WHEN** the user types "zzz" into Find component
- **THEN** the dropdown shows `No component matches "zzz"` with `role="status"` and has no option
