## MODIFIED Requirements

### Requirement: Selection is restored after a reload
When the inspected page loads a new document, the Components tab SHALL select the component with the same path of names as the one selected before (each step a name and its position among same-name siblings) as soon as a tree with that path arrives within 5 seconds, and SHALL announce "Selected <name> again after the page reloaded.". A selection by the user or another tab inside the 5 seconds SHALL end the restore. Hot module reloads and same-document navigations SHALL NOT trigger it.

#### Scenario: Same component after reload [unit]
- **GIVEN** the second `user-card` (in the `repeat` under `app`) is selected
- **WHEN** a new document is reported and the next tree has the same structure with new ids
- **THEN** the second `user-card` row is `aria-selected="true"` and the live region says "Selected user-card again after the page reloaded."

#### Scenario: User selects first [unit]
- **WHEN** the user selects a row before the path appears
- **THEN** the later tree with the path does not change the selection

#### Scenario: Reload in Chrome [e2e]
- **GIVEN** the panel shows the fixture with the second `user-card` selected
- **WHEN** the page is reloaded
- **THEN** within 5 s the selected tree row is the second `user-card` and the live region says "Selected user-card again after the page reloaded." (the new document may reuse the same ids)

#### Scenario: Late selection report [unit]
- **WHEN** DevTools reports the element it selects itself on the new document within 5 seconds after the restore, while the Aurelia panel is shown
- **THEN** the restored component stays selected
