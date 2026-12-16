## ADDED Requirements

### Requirement: Side effects show after an edit
After a successful write to a property of the selected component from the panel or the Elements pane, the inspector SHALL read that component's values once and update every row whose value changed, on Aurelia 1 and Aurelia 2, without selecting the component again. A failed write SHALL NOT trigger the read.

#### Scenario: Changed handler side effect [unit]
- **WHEN** the selected component's `step` is written successfully and the following values read returns `stepChanges` 2 where the row showed 1
- **THEN** the `stepChanges` row shows 2 and the component was not selected again

#### Scenario: Failed write [unit]
- **WHEN** a write answers with an error
- **THEN** no values read is made

#### Scenario: Profile card on both fixtures [e2e]
- **WHEN** on the v2 and the v1 fixture `/?profile` the user shows the profile card, selects `profile-card` and edits `step` to `5` in the panel, then does the same in the Elements pane
- **THEN** each time the `stepChanges` row goes up by one without another selection
