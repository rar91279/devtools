# detection-status-ui (delta)

## MODIFIED Requirements

### Requirement: Detection changes are announced once through one live region
Detection changes SHALL be announced through the single shell-owned `role="status"` `aria-live="polite"` region (ui-states "Single polite live region"), which stays in the DOM in every state. The detection notices themselves SHALL NOT carry `aria-live`. A state SHALL be announced once when it changes, not on every poll. `role="alert"` SHALL be used only for the extension-reloaded notice and section errors.

#### Scenario: Live region persists
- **WHEN** the state changes from `checking` to `detected`
- **THEN** the same `role="status"` `aria-live="polite"` element is present before and after the change, and the notice elements have no `aria-live` attribute

#### Scenario: No alert role on non-errors
- **WHEN** the sidebar shows variant A, variant B or disabled
- **THEN** no element in the notice has `role="alert"`

#### Scenario: Focus is not moved
- **WHEN** the detection state changes while focus is on a toolbar control
- **THEN** `document.activeElement` is unchanged
