## ADDED Requirements

### Requirement: Picker and highlight end when DevTools closes
When the hook receives the DevTools-closed message, it SHALL stop the element picker and remove the highlight overlay from the page.

#### Scenario: Close while picking [unit]
- **WHEN** the picker is active with a highlight shown and the devtools-closed message arrives
- **THEN** the picker listeners are removed and the overlay host is hidden (`display:none`)
