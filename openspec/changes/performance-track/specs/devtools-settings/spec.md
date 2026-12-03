## MODIFIED Requirements

### Requirement: Settings dialog from the gear
A gear button labelled "Settings" with `aria-haspopup="dialog"` and `aria-expanded` SHALL open a non-modal `role=dialog` labelled "Settings" that contains, in this order, a "Follow Elements selection" checkbox, a "Highlight on hover" checkbox, a "Flash components on update" checkbox (`component-update-highlighting`), a "Show Aurelia in the Performance panel" checkbox (`performance-track`) and a "Theme" radio group (Auto, Light, Dark).

#### Scenario: Gear opens the dialog
- **WHEN** the user activates the Settings button in `panel.html`
- **THEN** a dialog named "Settings" is visible, the gear has `aria-expanded="true"`, and focus is on the first control

#### Scenario: Escape closes and restores focus
- **WHEN** the dialog is open and the user presses Escape
- **THEN** the dialog is closed and focus is back on the Settings button

#### Scenario: Outside click closes
- **WHEN** the user clicks outside the open dialog
- **THEN** the dialog closes

#### Scenario: Performance track row order
- **WHEN** the dialog is open
- **THEN** the checkboxes read "Follow Elements selection", "Highlight on hover", "Flash components on update", "Show Aurelia in the Performance panel" in that order, so the performance track row comes directly after "Flash components on update" and before the Theme group

#### Scenario: Help lines share one class
- **WHEN** the dialog is open
- **THEN** the help lines under "Flash components on update" and "Show Aurelia in the Performance panel" both carry the `.setting-hint` class and no `.setting-help` element exists
