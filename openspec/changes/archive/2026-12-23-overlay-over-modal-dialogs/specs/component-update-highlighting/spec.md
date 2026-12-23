## ADDED Requirements

### Requirement: Flashes above a modal dialog
Where the page supports popovers the flash host SHALL be a manual popover, shown again when a modal dialog opened since the last draw, so flashes are painted above the dialog. It SHALL stay under `document.documentElement`.

#### Scenario: Flash above a modal dialog [unit]
- **WHEN** a modal dialog opens and a component inside it updates
- **THEN** the host is shown again as a popover once, and not on the next draw while the same dialog is open
